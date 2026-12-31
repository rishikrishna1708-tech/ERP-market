package com.marketflow.erp.common;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.security.authorization.AuthorizationDeniedException;
import org.springframework.web.server.ResponseStatusException;

import static org.junit.jupiter.api.Assertions.assertEquals;

class ApiExceptionHandlerTest {
    @Test
    void authorizationDenialReturnsForbiddenWithoutExposingExceptionDetails() {
        var response = new ApiExceptionHandler()
                .denied(new AuthorizationDeniedException("internal authorization detail"));

        assertEquals(HttpStatus.FORBIDDEN, response.getStatusCode());
        assertEquals("ACCESS_DENIED", response.getBody().get("code"));
        assertEquals("You do not have permission to access this resource.", response.getBody().get("message"));
    }

    @Test
    void workspaceMismatchOnlyIdentifiesTheRequestedPortal() {
        var response = new ApiExceptionHandler().status(new ResponseStatusException(
                HttpStatus.FORBIDDEN, "WORKSPACE_ROLE_MISMATCH:ADMIN"));

        assertEquals(HttpStatus.FORBIDDEN, response.getStatusCode());
        assertEquals("WORKSPACE_ROLE_MISMATCH", response.getBody().get("code"));
        assertEquals(
                "This account cannot access the Administrator portal. Sign in through your assigned portal or contact an Administrator.",
                response.getBody().get("message"));
    }
}
