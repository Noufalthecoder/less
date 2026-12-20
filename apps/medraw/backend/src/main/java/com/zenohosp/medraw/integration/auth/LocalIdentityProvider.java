package com.zenohosp.medraw.integration.auth;

import com.zenohosp.medraw.config.MedrawProperties;
import com.zenohosp.medraw.domain.AppUser;
import com.zenohosp.medraw.domain.Org;
import com.zenohosp.medraw.domain.UserRole;
import com.zenohosp.medraw.repo.AppUserRepository;
import com.zenohosp.medraw.repo.OrgRepository;
import com.zenohosp.medraw.tenant.TenantContext;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Base64;
import java.util.Comparator;
import java.util.Date;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import javax.crypto.SecretKey;
import org.springframework.context.annotation.Profile;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

/** Dev login: pick a seeded user, confirm a fake 6-digit code, get an HS256 JWT signed with a local key. */
@Component
@Profile("!live")
public class LocalIdentityProvider implements IdentityProvider {

    static final String ISSUER = "medraw-local";
    static final String GUEST_PREFIX = "guest:";
    private static final int MAX_MFA_ATTEMPTS = 5;
    private static final long MFA_TTL_SECONDS = 300;
    /** A refresh token stays usable this long after its first use, in case the reply never reached the browser. */
    static final long REFRESH_GRACE_SECONDS = 60;

    private record Challenge(UUID userId, UUID orgId, String code, Instant expiresAt, int attempts) {
    }

    private record RefreshSession(UUID userId, UUID orgId, Instant expiresAt, boolean used) {
    }

    private final OrgRepository orgs;
    private final AppUserRepository users;
    private final TransactionTemplate tx;
    private final MedrawProperties props;
    private final Clock clock;
    private final SecretKey key;
    private final SecureRandom random = new SecureRandom();
    private final Map<String, Challenge> challenges = new ConcurrentHashMap<>();
    private final Map<String, RefreshSession> refreshSessions = new ConcurrentHashMap<>();

    public LocalIdentityProvider(OrgRepository orgs, AppUserRepository users, TransactionTemplate tx,
            MedrawProperties props, Clock clock) {
        this.orgs = orgs;
        this.users = users;
        this.tx = tx;
        this.props = props;
        this.clock = clock;
        this.key = Keys.hmacShaKeyFor(props.jwtSecret().getBytes(StandardCharsets.UTF_8));
    }

    @Override
    public List<LoginOption> loginOptions() {
        List<LoginOption> out = new ArrayList<>();
        for (Org org : orgs.findAll(org.springframework.data.domain.Sort.by("name"))) {
            List<AppUser> orgUsers = TenantContext.callAs(org.getId(),
                    () -> tx.execute(s -> users.findAllByActiveTrueOrderByDisplayName()));
            orgUsers.stream()
                    // Guests are real people's browser identities, never something to pick from a list.
                    .filter(u -> !u.getHmsUserRef().startsWith(GUEST_PREFIX))
                    .sorted(Comparator.comparing((AppUser u) -> u.getRole().ordinal()).thenComparing(AppUser::getDisplayName))
                    .forEach(u -> out.add(new LoginOption(u.getId(), u.getDisplayName(), u.getRole(), org.getId(), org.getName())));
        }
        return out;
    }

    @Override
    public GuestLogin guestLogin(String guestKey, String displayName) {
        String key = guestKey == null || guestKey.isBlank() ? randomToken() : guestKey.trim();
        if (key.length() < 32 || key.length() > 128) {
            throw new AuthException("invalid guest key");
        }
        Org org = orgs.findByHmsTenantRef(props.guestOrgRef())
                .orElseThrow(() -> new AuthException("guest hospital not configured"));
        String ref = GUEST_PREFIX + hash(key).substring(0, 40);
        String name = cleanName(displayName);
        AppUser user = TenantContext.callAs(org.getId(), () -> tx.execute(s -> {
            users.insertGuestIfAbsent(org.getId(), ref, name == null ? "Guest " + (1000 + random.nextInt(9000)) : name);
            AppUser u = users.findByHmsUserRef(ref).orElseThrow(() -> new AuthException("guest not created"));
            if (name != null && !name.equals(u.getDisplayName())) {
                users.rename(u.getId(), name);
                u = users.findByHmsUserRef(ref).orElseThrow();
            }
            if (!u.isActive()) {
                throw new AuthException("user disabled");
            }
            return u;
        }));
        return new GuestLogin(key, issue(user));
    }

    static String cleanName(String raw) {
        if (raw == null) {
            return null;
        }
        String n = raw.replaceAll("\\p{Cntrl}", "").replaceAll("\\s+", " ").trim();
        if (n.isEmpty()) {
            return null;
        }
        return n.length() > 60 ? n.substring(0, 60) : n;
    }

    @Override
    public MfaChallenge startLogin(UUID userId) {
        AppUser user = findActiveUser(userId);
        if (user.getHmsUserRef().startsWith(GUEST_PREFIX)) {
            throw new AuthException("unknown user");
        }
        String code = String.format("%06d", random.nextInt(1_000_000));
        String id = randomToken();
        Instant expires = clock.instant().plusSeconds(MFA_TTL_SECONDS);
        challenges.put(id, new Challenge(user.getId(), user.getOrgId(), code, expires, 0));
        return new MfaChallenge(id, expires, code);
    }

    @Override
    public AuthTokens verifyMfa(String challengeId, String code) {
        if (challengeId == null || code == null) {
            throw new AuthException("invalid code");
        }
        Instant now = clock.instant();
        Challenge[] matched = {null};
        Challenge after = challenges.computeIfPresent(challengeId, (id, c) -> {
            if (c.expiresAt().isBefore(now) || c.attempts() >= MAX_MFA_ATTEMPTS) {
                return null;
            }
            if (MessageDigest.isEqual(c.code().getBytes(StandardCharsets.UTF_8), code.trim().getBytes(StandardCharsets.UTF_8))) {
                matched[0] = c;
                return null;
            }
            return new Challenge(c.userId(), c.orgId(), c.code(), c.expiresAt(), c.attempts() + 1);
        });
        if (matched[0] == null) {
            throw new AuthException(after == null ? "code expired, start again" : "invalid code");
        }
        Challenge ok = matched[0];
        return issue(activeIn(ok.orgId(), ok.userId()));
    }

    @Override
    public AuthTokens refresh(String refreshToken) {
        if (refreshToken == null) {
            throw new AuthException("missing refresh token");
        }
        String key = hash(refreshToken);
        Instant now = clock.instant();
        RefreshSession[] found = {null};
        // First use shortens the token's life to the grace window, so a browser whose reply was lost can ask again.
        refreshSessions.computeIfPresent(key, (k, s) -> {
            if (s.expiresAt().isBefore(now)) {
                return null;
            }
            found[0] = s;
            Instant graceEnd = now.plusSeconds(REFRESH_GRACE_SECONDS);
            return s.used() ? s : new RefreshSession(s.userId(), s.orgId(),
                    graceEnd.isBefore(s.expiresAt()) ? graceEnd : s.expiresAt(), true);
        });
        RefreshSession session = found[0];
        if (session == null) {
            throw new AuthException("session expired");
        }
        AppUser user;
        try {
            user = TenantContext.callAs(session.orgId(), () -> findActiveUser(session.userId()));
        } catch (AuthException e) {
            refreshSessions.remove(key);
            throw e;
        } catch (RuntimeException e) {
            // Database hiccup: put the session back as it was so the client can retry instead of being signed out.
            refreshSessions.put(key, session);
            throw e;
        }
        return issue(user);
    }

    @Override
    public void logout(String refreshToken) {
        if (refreshToken != null) {
            refreshSessions.remove(hash(refreshToken));
        }
    }

    @Override
    public AuthPrincipal verifyAccessToken(String accessToken) {
        try {
            Claims c = Jwts.parser().verifyWith(key).requireIssuer(ISSUER).clock(() -> Date.from(clock.instant()))
                    .build().parseSignedClaims(accessToken).getPayload();
            return new AuthPrincipal(UUID.fromString(c.getSubject()), UUID.fromString(c.get("org", String.class)),
                    UserRole.valueOf(c.get("role", String.class)), c.get("name", String.class));
        } catch (JwtException | IllegalArgumentException | NullPointerException e) {
            throw new AuthException("invalid or expired token");
        }
    }

    @Scheduled(fixedDelay = 60_000)
    void purgeExpired() {
        Instant now = clock.instant();
        challenges.values().removeIf(c -> c.expiresAt().isBefore(now));
        refreshSessions.values().removeIf(s -> s.expiresAt().isBefore(now));
    }

    AuthTokens issue(AppUser user) {
        Instant now = clock.instant();
        Instant exp = now.plus(props.accessTokenTtl());
        String jwt = Jwts.builder().issuer(ISSUER).subject(user.getId().toString())
                .claim("org", user.getOrgId().toString()).claim("role", user.getRole().name())
                .claim("name", user.getDisplayName()).id(UUID.randomUUID().toString())
                .issuedAt(Date.from(now)).expiration(Date.from(exp)).signWith(key).compact();
        String refresh = randomToken();
        refreshSessions.put(hash(refresh), new RefreshSession(user.getId(), user.getOrgId(), now.plus(props.refreshTokenTtl()), false));
        return new AuthTokens(jwt, exp, refresh,
                new AuthPrincipal(user.getId(), user.getOrgId(), user.getRole(), user.getDisplayName()));
    }

    private AppUser findActiveUser(UUID userId) {
        if (userId == null) {
            throw new AuthException("unknown user");
        }
        UUID org = TenantContext.current();
        if (org != null) {
            return activeIn(org, userId);
        }
        for (Org o : orgs.findAll()) {
            AppUser u = TenantContext.callAs(o.getId(), () -> tx.execute(s -> users.findById(userId).orElse(null)));
            if (u != null) {
                if (!u.isActive()) {
                    throw new AuthException("user disabled");
                }
                return u;
            }
        }
        throw new AuthException("unknown user");
    }

    private AppUser activeIn(UUID org, UUID userId) {
        AppUser u = TenantContext.callAs(org, () -> tx.execute(s -> users.findById(userId).orElse(null)));
        if (u == null || !u.isActive()) {
            throw new AuthException("user disabled or unknown");
        }
        return u;
    }

    private String randomToken() {
        byte[] b = new byte[32];
        random.nextBytes(b);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(b);
    }

    private static String hash(String token) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8)));
        } catch (java.security.NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
