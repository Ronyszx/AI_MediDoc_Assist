package com.mediassist.platform.access.domain;

public interface WorkspaceAccountRepository {

    boolean createIfAbsent(String username, String passwordHash, String role);
}
