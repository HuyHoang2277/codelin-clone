package com.codelin.courseservice.config; // Nhớ đổi package cho đúng từng service (auth/course)

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Arrays;
import java.util.List;
import java.util.stream.Collectors;

public class InternalAuthFilter extends OncePerRequestFilter {

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain) throws ServletException, IOException {

        String userId = request.getHeader("X-auth-user-id");
        String rolesStr = request.getHeader("X-auth-user-role");

        if (userId != null && rolesStr != null) {
            try {

                List<SimpleGrantedAuthority> authorities = Arrays.stream(rolesStr.split(","))
                        .map(role -> {
                            String trimmedRole = role.trim();
                            if (trimmedRole.startsWith("ROLE_")) {
                                return new SimpleGrantedAuthority(trimmedRole);
                            } else {
                                return new SimpleGrantedAuthority("ROLE_" + trimmedRole); // Tự động thêm ROLE_
                            }
                        })
                        .collect(Collectors.toList());

                UsernamePasswordAuthenticationToken auth = new UsernamePasswordAuthenticationToken(
                        userId,
                        null,
                        authorities
                );

                SecurityContextHolder.getContext().setAuthentication(auth);

            } catch (Exception e) {
                System.err.println(">>> Lỗi set auth: " + e.getMessage());
            }
        } else {
        }

        filterChain.doFilter(request, response);
    }
}