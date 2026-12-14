package com.mediassist.platform.access.api;

import io.swagger.v3.oas.annotations.Operation;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class SessionController {

    @GetMapping("/api/v1/auth/session")
    @Operation(summary = "Get the current workspace identity and CSRF token")
    public SessionResponse session(HttpServletRequest request, CsrfToken token) {
        return new SessionResponse(request.getRemoteUser(), request.isUserInRole("EDITOR"), token.getToken());
    }

    public record SessionResponse(String username, boolean canEdit, String csrfToken) {
    }
}
