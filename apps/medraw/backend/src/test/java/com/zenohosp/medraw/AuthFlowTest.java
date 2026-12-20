package com.zenohosp.medraw;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.zenohosp.medraw.api.AuthController;
import com.zenohosp.medraw.api.Dtos.GuestRequest;
import com.zenohosp.medraw.api.Dtos.GuestResponse;
import com.zenohosp.medraw.config.MedrawProperties;
import com.zenohosp.medraw.integration.auth.AuthException;
import com.zenohosp.medraw.integration.auth.AuthTokens;
import com.zenohosp.medraw.integration.auth.IdentityProvider;
import com.zenohosp.medraw.integration.auth.LocalIdentityProvider;
import com.zenohosp.medraw.integration.auth.LoginOption;
import com.zenohosp.medraw.integration.auth.MfaChallenge;
import com.zenohosp.medraw.repo.AppUserRepository;
import com.zenohosp.medraw.repo.OrgRepository;
import com.zenohosp.medraw.security.ApiException;
import com.zenohosp.medraw.service.AuditService;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicLong;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.transaction.support.TransactionTemplate;

@IntegrationTest
class AuthFlowTest {

    @Autowired
    IdentityProvider identity;
    @Autowired
    OrgRepository orgs;
    @Autowired
    AppUserRepository users;
    @Autowired
    TransactionTemplate tx;
    @Autowired
    MedrawProperties props;
    @Autowired
    AuditService audit;

    private static String tamper(String jwt) {
        String[] p = jwt.split("\\.");
        String forged = java.util.Base64.getUrlEncoder().withoutPadding().encodeToString(
                new String(java.util.Base64.getUrlDecoder().decode(p[1])).replace("consultant", "admin").getBytes());
        return p[0] + "." + forged + "." + p[2];
    }

    @Test
    void devLoginListsBothHospitals() {
        List<LoginOption> users = identity.loginOptions();
        assertThat(users).extracting(LoginOption::orgId).contains(Fixtures.ORG_A, Fixtures.ORG_B);
        assertThat(users).hasSizeGreaterThanOrEqualTo(10);
    }

    @Test
    void mfaCodeIsSingleUseEvenUnderConcurrency() throws Exception {
        MfaChallenge c = identity.startLogin(Fixtures.A_RESIDENT);
        ExecutorService pool = Executors.newFixedThreadPool(6);
        List<Future<Boolean>> results = new ArrayList<>();
        for (int i = 0; i < 6; i++) {
            results.add(pool.submit((Callable<Boolean>) () -> {
                try {
                    identity.verifyMfa(c.challengeId(), c.devCode());
                    return true;
                } catch (AuthException e) {
                    return false;
                }
            }));
        }
        int ok = 0;
        for (Future<Boolean> f : results) {
            ok += f.get() ? 1 : 0;
        }
        pool.shutdown();
        assertThat(ok).isEqualTo(1);
    }

    @Test
    void wrongCodesLockTheChallenge() {
        MfaChallenge c = identity.startLogin(Fixtures.A_RESIDENT);
        for (int i = 0; i < 5; i++) {
            assertThatThrownBy(() -> identity.verifyMfa(c.challengeId(), "xxxxxx")).isInstanceOf(AuthException.class);
        }
        assertThatThrownBy(() -> identity.verifyMfa(c.challengeId(), c.devCode())).isInstanceOf(AuthException.class);
    }

    @Test
    void tokenRoundTripAndRefreshRotates() {
        MfaChallenge c = identity.startLogin(Fixtures.A_CONSULTANT);
        AuthTokens t = identity.verifyMfa(c.challengeId(), c.devCode());
        assertThat(identity.verifyAccessToken(t.accessToken()).orgId()).isEqualTo(Fixtures.ORG_A);
        AuthTokens t2 = identity.refresh(t.refreshToken());
        assertThat(t2.principal().userId()).isEqualTo(Fixtures.A_CONSULTANT);
        assertThat(t2.refreshToken()).isNotEqualTo(t.refreshToken());
        identity.logout(t.refreshToken());
        assertThatThrownBy(() -> identity.refresh(t.refreshToken())).isInstanceOf(AuthException.class);
        assertThatThrownBy(() -> identity.verifyAccessToken(tamper(t.accessToken()))).isInstanceOf(AuthException.class);
    }

    @Test
    void usedRefreshTokenWorksAgainOnlyInsideTheGraceWindow() {
        AtomicLong now = new AtomicLong(System.currentTimeMillis());
        Clock clock = new Clock() {
            public java.time.ZoneId getZone() { return ZoneOffset.UTC; }
            public Clock withZone(java.time.ZoneId z) { return this; }
            public Instant instant() { return Instant.ofEpochMilli(now.get()); }
        };
        IdentityProvider local = new LocalIdentityProvider(orgs, users, tx, props, clock);
        AuthTokens first = local.guestLogin(null, null).tokens();

        // The reply to the first refresh is "lost": the browser asks again with the same token and still gets a session.
        AuthTokens lost = local.refresh(first.refreshToken());
        now.addAndGet(20_000);
        AuthTokens retried = local.refresh(first.refreshToken());
        assertThat(retried.principal().userId()).isEqualTo(first.principal().userId());
        assertThat(retried.refreshToken()).isNotIn(first.refreshToken(), lost.refreshToken());

        // After the window the old token is dead, while the ones issued from it carry on.
        now.addAndGet(45_000);
        assertThatThrownBy(() -> local.refresh(first.refreshToken())).isInstanceOf(AuthException.class);
        assertThat(local.refresh(retried.refreshToken()).principal().userId()).isEqualTo(first.principal().userId());
        // A token that was never used keeps its full life, far beyond the grace window.
        now.addAndGet(60 * 60_000);
        assertThat(local.refresh(lost.refreshToken()).principal().userId()).isEqualTo(first.principal().userId());
    }

    @Test
    void accessCodeGatesGuestSignInAndLocksOutGuessing() {
        MedrawProperties gated = new MedrawProperties(props.jwtSecret(), props.internalSecret(), props.blobDir(),
                props.accessTokenTtl(), props.refreshTokenTtl(), props.compactionEveryUpdates(), props.compactionEvery(),
                props.clientSchemaVersion(), props.guestOrgRef(), props.storage(), props.uploadConcurrency(),
                props.keepAutoVersions(), props.newGuestsPerTenMinutes(), false, "", " ward-7-secret ");
        AuthController api = new AuthController(identity, audit, Clock.systemUTC(), gated);
        MockHttpServletRequest ward = new MockHttpServletRequest();
        ward.setRemoteAddr("10.1.1.1");

        assertThatThrownBy(() -> api.guest(new GuestRequest(null, null, null), ward))
                .isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.code()).isEqualTo("access_code_required"));
        assertThatThrownBy(() -> api.guest(new GuestRequest(null, null, "nope"), ward))
                .isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.code()).isEqualTo("access_code_wrong"));
        GuestResponse ok = api.guest(new GuestRequest(null, null, "ward-7-secret"), ward);
        assertThat(ok.session().accessToken()).isNotBlank();

        // Ten wrong codes lock the address out, even for the right code; another address is unaffected.
        MockHttpServletRequest guesser = new MockHttpServletRequest();
        guesser.setRemoteAddr("10.9.9.9");
        for (int i = 0; i < 10; i++) {
            String guess = "guess-" + i;
            assertThatThrownBy(() -> api.guest(new GuestRequest(null, null, guess), guesser))
                    .isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.status()).isEqualTo(403));
        }
        assertThatThrownBy(() -> api.guest(new GuestRequest(null, null, "ward-7-secret"), guesser))
                .isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.status()).isEqualTo(429));
        assertThat(api.guest(new GuestRequest(ok.guestKey(), null, "ward-7-secret"), ward).guestKey()).isEqualTo(ok.guestKey());

        // With no code configured the site stays open, as before.
        AuthController open = new AuthController(identity, audit, Clock.systemUTC(), props);
        assertThat(open.guest(new GuestRequest(null, null, null), guesser).session().accessToken()).isNotBlank();
    }

    @Test
    void guestKeyMapsToOneStableUserAndCanRename() {
        var first = identity.guestLogin(null, null);
        var again = identity.guestLogin(first.guestKey(), "Dr. Visitor");
        assertThat(again.tokens().principal().userId()).isEqualTo(first.tokens().principal().userId());
        assertThat(again.tokens().principal().displayName()).isEqualTo("Dr. Visitor");
        assertThat(first.tokens().principal().displayName()).startsWith("Guest ");
        var other = identity.guestLogin(null, "Someone else");
        assertThat(other.tokens().principal().userId()).isNotEqualTo(first.tokens().principal().userId());
        assertThatThrownBy(() -> identity.guestLogin("short", null)).isInstanceOf(AuthException.class);
    }
}
