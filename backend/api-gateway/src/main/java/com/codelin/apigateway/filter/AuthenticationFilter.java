package com.codelin.apigateway.filter;

import com.codelin.apigateway.util.JwtUtil;
import io.jsonwebtoken.Claims;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cloud.gateway.filter.GatewayFilter;
import org.springframework.cloud.gateway.filter.factory.AbstractGatewayFilterFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
public class AuthenticationFilter extends AbstractGatewayFilterFactory<AuthenticationFilter.Config> {

    @Autowired
    private RouteValidator validator;

    @Autowired
    private JwtUtil jwtUtil;

    public AuthenticationFilter() {
        super(Config.class);
    }

    @Override
    public GatewayFilter apply(Config config) {
        return ((exchange, chain) -> {
            if (validator.isSecured.test(exchange.getRequest())) {
                if (!exchange.getRequest().getHeaders().containsKey(HttpHeaders.AUTHORIZATION)) {
                    throw new RuntimeException("Missing authorization header");
                }
                String authHeader = exchange.getRequest().getHeaders().get(HttpHeaders.AUTHORIZATION).get(0);
                if (authHeader != null && authHeader.startsWith("Bearer ")) {
                    authHeader = authHeader.substring(7);
                }
                try {
                    jwtUtil.validateToken(authHeader);
                    Claims claims = jwtUtil.getAllClaimsFromToken(authHeader);
                    String userId = String.valueOf(claims.get("userId"));
                    if (userId == null || "null".equals(userId)) {
                        userId = claims.getSubject();
                    }
                    String roleString = "";
                    if (claims.get("roles") != null) {
                        Object rolesObj = claims.get("roles");
                        if (rolesObj instanceof List) {
                            List<?> list = (List<?>) rolesObj;
                            roleString = String.join(",", list.stream().map(Object::toString).toArray(String[]::new));
                        } else {
                            roleString = String.valueOf(rolesObj);
                        }
                    }
                    else if (claims.get("role") != null) {
                        roleString = String.valueOf(claims.get("role"));
                    } else {
                        roleString = "ROLE_USER";
                    }
                    System.out.println(">>> GATEWAY FILTER PASS:");
                    System.out.println("    - User ID: " + userId);
                    System.out.println("    - Roles:   " + roleString);
                    exchange.getRequest().mutate()
                            .header("X-auth-user-id", userId)
                            .header("X-auth-user-role", roleString)
                            .build();
                } catch (Exception e) {
                    System.err.println(">>> GATEWAY BLOCK: Token invalid or expired. Msg: " + e.getMessage());
                    throw new RuntimeException("Unauthorized access to application");
                }
            }
            return chain.filter(exchange);
        });
    }
    public static class Config {
    }
}