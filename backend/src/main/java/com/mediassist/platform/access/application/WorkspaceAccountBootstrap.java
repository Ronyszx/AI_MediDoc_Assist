package com.mediassist.platform.access.application;

import com.mediassist.platform.access.domain.WorkspaceAccountRepository;
import java.nio.charset.StandardCharsets;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.env.Environment;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

@Component
public class WorkspaceAccountBootstrap implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(WorkspaceAccountBootstrap.class);

    private final WorkspaceAccountRepository accounts;
    private final PasswordEncoder encoder;
    private final Environment environment;

    public WorkspaceAccountBootstrap(WorkspaceAccountRepository accounts, PasswordEncoder encoder, Environment environment) {
        this.accounts = accounts;
        this.encoder = encoder;
        this.environment = environment;
    }

    @Override
    public void run(ApplicationArguments args) {
        String username = environment.getProperty("mediassist.bootstrap.username");
        String password = environment.getProperty("mediassist.bootstrap.password");
        String role = environment.getProperty("mediassist.bootstrap.role", "EDITOR");
        if (username == null && password == null) {
            return;
        }

        if (username == null || !username.matches("[a-z0-9][a-z0-9._-]{0,63}")
                || !Set.of("EDITOR", "REVIEWER").contains(role)) {
            throw new IllegalArgumentException("Invalid bootstrap username or role. See the workspace setup guide.");
        }
        if (password == null || password.isBlank() || password.length() < 12
                || password.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new IllegalArgumentException("Bootstrap password must have at least 12 characters and at most 72 UTF-8 bytes.");
        }

        if (accounts.createIfAbsent(username, encoder.encode(password), role)) {
            log.info("Workspace account created. Remove the bootstrap variables before restarting.");
        } else {
            log.warn("Workspace account already exists. Credentials and permissions were left unchanged.");
        }
    }
}
