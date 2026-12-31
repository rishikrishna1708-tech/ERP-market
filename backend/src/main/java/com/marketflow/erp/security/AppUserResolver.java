package com.marketflow.erp.security;

import com.google.firebase.auth.FirebaseToken;
import com.marketflow.erp.users.AppRole;
import com.marketflow.erp.users.AppUserEntity;
import com.marketflow.erp.users.AppUserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;

@Service
public class AppUserResolver {
    private final AppUserRepository users;
    private final String bootstrapAdminUid;

    public AppUserResolver(
            AppUserRepository users,
            @Value("${marketflow.bootstrap.admin-uid:}") String bootstrapAdminUid) {
        this.users = users;
        this.bootstrapAdminUid = bootstrapAdminUid == null ? "" : bootstrapAdminUid.trim();
    }

    @Transactional
    public AppUserEntity resolve(FirebaseToken token) {
        return users.findByFirebaseUid(token.getUid())
                .orElseGet(() -> bootstrapFirstAdmin(token));
    }

    private AppUserEntity bootstrapFirstAdmin(FirebaseToken token) {
        if (bootstrapAdminUid.isBlank() || !bootstrapAdminUid.equals(token.getUid())) {
            throw new UserProvisioningException("This Firebase account has not been provisioned by the administrator.");
        }

        String email = token.getEmail();
        if (email == null || email.isBlank()) {
            throw new UserProvisioningException("The administrator Firebase account must have an email address.");
        }

        AppUserEntity admin = new AppUserEntity();
        admin.setFirebaseUid(token.getUid());
        admin.setEmail(email.toLowerCase(Locale.ROOT));
        String displayName = token.getName();
        admin.setDisplayName(displayName == null || displayName.isBlank() ? email.split("@")[0] : displayName);
        admin.setRole(AppRole.ADMIN);
        admin.setActive(true);

        try {
            return users.saveAndFlush(admin);
        } catch (DataIntegrityViolationException race) {
            return users.findByFirebaseUid(token.getUid()).orElseThrow(() -> race);
        }
    }
}
