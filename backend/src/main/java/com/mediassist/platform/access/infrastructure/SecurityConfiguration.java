package com.mediassist.platform.access.infrastructure;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.mediassist.platform.shared.api.ApiErrorResponse;
import jakarta.servlet.DispatcherType;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.LocalDateTime;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;

@Configuration(proxyBeanMethods = false)
public class SecurityConfiguration {

    private final ObjectMapper objectMapper;

    public SecurityConfiguration(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    @Bean
    PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder(12);
    }

    @Bean
    SecurityFilterChain workspaceSecurity(HttpSecurity http) throws Exception {
        return http
            .requestCache(cache -> cache.disable())
            .authorizeHttpRequests(routes -> routes
                .dispatcherTypeMatchers(DispatcherType.ERROR).permitAll()
                .requestMatchers(HttpMethod.GET, "/api/v1/auth/session", "/actuator/health").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/v1/patients", "/api/v1/patients/**",
                    "/api/v1/documents/**").hasAnyRole("EDITOR", "REVIEWER")
                .requestMatchers(HttpMethod.POST, "/api/v1/documents/*/semantic-search",
                    "/api/v1/documents/*/questions").hasAnyRole("EDITOR", "REVIEWER")
                .requestMatchers(HttpMethod.POST, "/api/v1/patients", "/api/v1/patients/*/documents",
                    "/api/v1/patients/*/documents/upload", "/api/v1/documents/*/extract",
                    "/api/v1/documents/*/chunk", "/api/v1/documents/*/embeddings").hasRole("EDITOR")
                .requestMatchers(HttpMethod.PUT, "/api/v1/patients/*").hasRole("EDITOR")
                .requestMatchers(HttpMethod.PATCH, "/api/v1/patients/*/status",
                    "/api/v1/documents/*/status").hasRole("EDITOR")
                .requestMatchers(HttpMethod.GET, "/swagger-ui", "/swagger-ui/**", "/api-docs/**").hasRole("EDITOR")
                .anyRequest().denyAll())
            .formLogin(login -> login
                .loginPage("/api/v1/auth/login")
                .loginProcessingUrl("/api/v1/auth/login")
                .successHandler((request, response, auth) -> response.setStatus(HttpServletResponse.SC_NO_CONTENT))
                .failureHandler((request, response, error) ->
                    writeError(request, response, HttpStatus.UNAUTHORIZED, "Invalid username or password.")))
            .logout(logout -> logout
                .logoutUrl("/api/v1/auth/logout")
                .logoutSuccessHandler((request, response, auth) -> response.setStatus(HttpServletResponse.SC_NO_CONTENT)))
            .exceptionHandling(errors -> errors
                .authenticationEntryPoint((request, response, error) ->
                    writeError(request, response, HttpStatus.UNAUTHORIZED, "Sign in to access the workspace."))
                .accessDeniedHandler((request, response, error) -> denyAccess(request, response)))
            .build();
    }

    private void denyAccess(HttpServletRequest request, HttpServletResponse response) throws IOException {
        // CSRF validation can run before anonymous authentication when the session has expired.
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated()) {
            writeError(request, response, HttpStatus.UNAUTHORIZED, "Session expired. Sign in again.");
        } else {
            writeError(request, response, HttpStatus.FORBIDDEN, "Request not permitted. Check your role or refresh the page.");
        }
    }

    private void writeError(HttpServletRequest request, HttpServletResponse response, HttpStatus status,
                            String message) throws IOException {
        response.setStatus(status.value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        objectMapper.writeValue(response.getOutputStream(), new ApiErrorResponse(
            LocalDateTime.now(), status.value(), status.getReasonPhrase(), message, request.getRequestURI()
        ));
    }
}
