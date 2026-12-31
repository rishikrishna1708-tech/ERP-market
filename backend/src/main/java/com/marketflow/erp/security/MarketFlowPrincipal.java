package com.marketflow.erp.security;

import com.marketflow.erp.users.AppRole;

import java.util.UUID;

public record MarketFlowPrincipal(
        UUID userId,
        String firebaseUid,
        String email,
        String displayName,
        AppRole role,
        UUID sessionId
) { }
