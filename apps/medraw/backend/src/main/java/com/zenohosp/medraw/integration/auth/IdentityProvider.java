package com.zenohosp.medraw.integration.auth;

import java.util.List;
import java.util.UUID;

/** Login + MFA + token verification. Local: dev login with fake MFA; live: ZenoHosp SSO (OIDC). */
public interface IdentityProvider {

    List<LoginOption> loginOptions();

    /** No sign-up: a browser-held random key maps to one guest user; null key creates a new guest. */
    GuestLogin guestLogin(String guestKey, String displayName);

    MfaChallenge startLogin(UUID userId);

    AuthTokens verifyMfa(String challengeId, String code);

    AuthTokens refresh(String refreshToken);

    void logout(String refreshToken);

    /** Throws AuthException if the token is invalid or expired. */
    AuthPrincipal verifyAccessToken(String accessToken);
}
