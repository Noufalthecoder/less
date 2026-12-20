package com.zenohosp.medraw.api;

import com.zenohosp.medraw.api.Dtos.GuestRequest;
import com.zenohosp.medraw.api.Dtos.GuestResponse;
import com.zenohosp.medraw.api.Dtos.LoginRequest;
import com.zenohosp.medraw.api.Dtos.MfaRequest;
import com.zenohosp.medraw.api.Dtos.RefreshRequest;
import com.zenohosp.medraw.api.Dtos.TokenResponse;
import com.zenohosp.medraw.api.Dtos.UserDto;
import com.zenohosp.medraw.integration.auth.AuthTokens;
import com.zenohosp.medraw.integration.auth.GuestLogin;
import com.zenohosp.medraw.integration.auth.IdentityProvider;
import com.zenohosp.medraw.integration.auth.LoginOption;
import com.zenohosp.medraw.integration.auth.MfaChallenge;
import com.zenohosp.medraw.config.MedrawProperties;
import com.zenohosp.medraw.security.ApiException;
import com.zenohosp.medraw.security.RateLimiter;
import com.zenohosp.medraw.service.AuditService;
import jakarta.servlet.http.HttpServletRequest;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Clock;
import com.zenohosp.medraw.tenant.TenantContext;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final IdentityProvider identity;
    private final AuditService audit;

    private final boolean devLoginEnabled;
    private final RateLimiter newGuests;
    private final RateLimiter guestLogins;
    private final RateLimiter wrongCodes;
    private final byte[] accessCodeHash;

    public AuthController(IdentityProvider identity, AuditService audit, Clock clock, MedrawProperties props) {
        this.identity = identity;
        this.audit = audit;
        this.devLoginEnabled = props.devLoginEnabled();
        int perWindow = Math.max(1, props.newGuestsPerTenMinutes());
        this.newGuests = new RateLimiter(perWindow, 10 * 60_000L, clock);
        this.guestLogins = new RateLimiter(perWindow * 20, 10 * 60_000L, clock);
        this.wrongCodes = new RateLimiter(10, 10 * 60_000L, clock);
        String code = props.accessCode() == null ? "" : props.accessCode().trim();
        this.accessCodeHash = code.isEmpty() ? null : sha256(code);
    }

    @GetMapping("/dev/users")
    public List<LoginOption> devUsers() {
        requireDevLogin();
        return identity.loginOptions();
    }

    /**
     * Returning guests (known key) are limited generously; brand-new identities sparingly, because each one
     * creates a user row and anyone on the internet can call this.
     */
    @PostMapping("/guest")
    public GuestResponse guest(@Valid @RequestBody GuestRequest req, HttpServletRequest http) {
        requireAccessCode(req.accessCode(), http.getRemoteAddr());
        boolean isNew = req.guestKey() == null || req.guestKey().isBlank();
        RateLimiter limiter = isNew ? newGuests : guestLogins;
        if (!limiter.tryAcquire(http.getRemoteAddr())) {
            throw new ApiException(429, "too many sign-ins from this network, please try again in a few minutes");
        }
        GuestLogin g = identity.guestLogin(req.guestKey(), req.displayName());
        return new GuestResponse(g.guestKey(), toResponse(g.tokens()));
    }

    @PostMapping("/dev/login")
    public MfaChallenge devLogin(@Valid @RequestBody LoginRequest req) {
        requireDevLogin();
        return identity.startLogin(req.userId());
    }

    @PostMapping("/mfa")
    public TokenResponse mfa(@Valid @RequestBody MfaRequest req) {
        requireDevLogin();
        AuthTokens t = identity.verifyMfa(req.challengeId(), req.code());
        TenantContext.callAs(t.principal().orgId(), () -> {
            audit.record(t.principal().userId(), "auth.login", null, "user", t.principal().userId().toString(), Map.of());
            return null;
        });
        return toResponse(t);
    }

    @PostMapping("/refresh")
    public TokenResponse refresh(@Valid @RequestBody RefreshRequest req) {
        return toResponse(identity.refresh(req.refreshToken()));
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(@Valid @RequestBody RefreshRequest req) {
        identity.logout(req.refreshToken());
        return ResponseEntity.noContent().build();
    }

    /** With an access code configured a browser must give it to get an identity; ten wrong tries lock the address out. */
    private void requireAccessCode(String given, String address) {
        if (accessCodeHash == null) {
            return;
        }
        if (wrongCodes.isSpent(address)) {
            throw new ApiException(429, "too many wrong access codes from this network, please try again in ten minutes");
        }
        if (given == null || given.isBlank()) {
            throw new ApiException(403, "this site needs an access code", "access_code_required");
        }
        if (!MessageDigest.isEqual(sha256(given.trim()), accessCodeHash)) {
            wrongCodes.tryAcquire(address);
            throw new ApiException(403, "that access code is not right", "access_code_wrong");
        }
    }

    private static byte[] sha256(String value) {
        try {
            return MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8));
        } catch (java.security.NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    private void requireDevLogin() {
        if (!devLoginEnabled) {
            throw new ApiException(404, "not found");
        }
    }

    private static TokenResponse toResponse(AuthTokens t) {
        var p = t.principal();
        return new TokenResponse(t.accessToken(), t.accessExpiresAt(), t.refreshToken(),
                new UserDto(p.userId(), p.displayName(), p.role(), p.orgId()));
    }
}
