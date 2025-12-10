package com.codelin.courseservice.config;

import com.codelin.courseservice.config.InternalAuthFilter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.http.HttpMethod;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                .csrf(AbstractHttpConfigurer::disable)
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(HttpMethod.GET, "/api/v1/categories/**").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/v1/courses/**").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/v1/reviews/**").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/v1/chapters/**").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/v1/lessons/**").permitAll()

                        .requestMatchers(HttpMethod.GET, "/api/v1/coupons/**").permitAll()

                        .requestMatchers(HttpMethod.POST, "/api/v1/courses/*/enroll").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/v1/courses/*/check-enrollment").permitAll()

                        .anyRequest().authenticated()
                )
                .addFilterBefore(new InternalAuthFilter(), UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }
}