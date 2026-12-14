package com.mediassist.platform.access.infrastructure;

import com.mediassist.platform.access.domain.WorkspaceAccountRepository;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Repository;

@Repository
public class WorkspaceAccounts implements UserDetailsService, WorkspaceAccountRepository {

    private final JdbcClient jdbc;

    public WorkspaceAccounts(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public UserDetails loadUserByUsername(String username) {
        return jdbc.sql("SELECT username, password_hash, role, enabled FROM workspace_accounts WHERE username = ?")
            .param(username)
            .query((row, index) -> User.withUsername(row.getString("username"))
                .password(row.getString("password_hash"))
                .roles(row.getString("role"))
                .disabled(!row.getBoolean("enabled"))
                .build())
            .optional()
            .orElseThrow(() -> new UsernameNotFoundException("Unknown account"));
    }

    @Override
    public boolean createIfAbsent(String username, String passwordHash, String role) {
        return jdbc.sql("""
                INSERT INTO workspace_accounts (username, password_hash, role)
                VALUES (?, ?, ?) ON CONFLICT (username) DO NOTHING
                """)
            .param(username)
            .param(passwordHash)
            .param(role)
            .update() == 1;
    }
}
