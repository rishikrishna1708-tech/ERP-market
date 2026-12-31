package com.marketflow.erp.security;

import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseToken;
import com.marketflow.erp.users.AppUserRepository;
import jakarta.servlet.FilterChain;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.transaction.CannotCreateTransactionException;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class FirebaseAuthenticationFilterTest {
    @Test
    void returnsSafeServiceUnavailableWhenDatabaseTransactionCannotStart() throws Exception {
        FirebaseAuth firebaseAuth = mock(FirebaseAuth.class);
        FirebaseToken decodedToken = mock(FirebaseToken.class);
        AppUserResolver userResolver = mock(AppUserResolver.class);
        FirebaseAuthenticationFilter filter = new FirebaseAuthenticationFilter(
                firebaseAuth,
                userResolver,
                mock(AppUserRepository.class),
                mock(AuthSessionService.class));
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/v1/auth/me");
        request.setServletPath("/api/v1/auth/me");
        request.addHeader("Authorization", "Bearer test-id-token");
        MockHttpServletResponse response = new MockHttpServletResponse();
        FilterChain chain = mock(FilterChain.class);

        when(firebaseAuth.verifyIdToken("test-id-token", true)).thenReturn(decodedToken);
        when(userResolver.resolve(decodedToken))
                .thenThrow(new CannotCreateTransactionException("database unavailable"));

        filter.doFilter(request, response, chain);

        assertEquals(503, response.getStatus());
        assertTrue(response.getContentAsString().contains("\"code\":\"AUTH_DATABASE_UNAVAILABLE\""));
        assertTrue(response.getContentAsString().contains("Please retry."));
        verify(chain, org.mockito.Mockito.never()).doFilter(request, response);
    }
}
