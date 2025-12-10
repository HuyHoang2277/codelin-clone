package com.codelin.apigateway.filter;

import org.springframework.http.HttpMethod;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.function.Predicate;

@Component
public class RouteValidator {

    public static final List<String> openApiEndpoints = List.of(
            "/api/v1/auth/register",
            "/api/v1/auth/login",
            "/api/v1/auth/forgot-password",
            "/api/v1/auth/reset-password",

            "/api/v1/payments/vn-pay-callback",

            "/eureka",

            "/ws"
    );

    public Predicate<ServerHttpRequest> isSecured = request -> {
        if (openApiEndpoints.stream().anyMatch(uri -> request.getURI().getPath().contains(uri))) {
            return false;
        }

        if (request.getMethod().equals(HttpMethod.GET)) {
            String path = request.getURI().getPath();

            if (path.contains("/admin") ||
                    path.contains("/my-profile") ||
                    path.contains("/my-courses") ||
                    path.contains("/check-enrollment") ||
                    path.contains("/access") ||
                    path.contains("/activity-log") ||

                    path.contains("/api/notifications/user") ||

                    path.equals("/api/v1/payments")) {

                return true;
            }

            if (path.contains("/api/v1/categories") ||
                    path.contains("/api/v1/courses") ||
                    path.contains("/api/v1/chapters") ||
                    path.contains("/api/v1/lessons") ||
                    path.contains("/api/v1/reviews") ||
                    path.contains("/api/v1/coupons/check")) {

                return false;
            }
        }

        return true;
    };
}