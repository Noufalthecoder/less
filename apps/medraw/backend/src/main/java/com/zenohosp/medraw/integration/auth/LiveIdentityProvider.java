package com.zenohosp.medraw.integration.auth;

import java.util.List;
import java.util.UUID;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

/** TODO live: verify ZenoHosp SSO (OIDC) tokens against its JWKS; login and MFA happen at the SSO. */
@Component
@Profile("live")
public class LiveIdentityProvider implements IdentityProvider {

    private static UnsupportedOperationException notYet() {
        return new UnsupportedOperationException("ZenoHosp SSO integration not configured yet");
    }

    @Override
    public List<LoginOption> loginOptions() {
        return List.of();
    }

    @Override
    public GuestLogin guestLogin(String guestKey, String displayName) {
        throw notYet();
    }

    @Override
    public MfaChallenge startLogin(UUID userId) {
        throw notYet();
    }

    @Override
    public AuthTokens verifyMfa(String challengeId, String code) {
        throw notYet();
    }

    @Override
    public AuthTokens refresh(String refreshToken) {
        throw notYet();
    }

    @Override
    public void logout(String refreshToken) {
        throw notYet();
    }

    @Override
    public AuthPrincipal verifyAccessToken(String accessToken) {
        throw notYet();
    }
}
