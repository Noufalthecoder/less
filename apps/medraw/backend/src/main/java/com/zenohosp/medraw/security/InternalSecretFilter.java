package com.zenohosp.medraw.security;

import com.zenohosp.medraw.tenant.TenantContext;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.List;
import java.util.UUID;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * A valid X-Internal-Secret grants ROLE_INTERNAL, which /internal/** requires in SecurityConfig.
 * The decision never depends on the raw URL, so encoded paths cannot slip past it.
 */
public class InternalSecretFilter extends OncePerRequestFilter {

    public static final String ROLE = "ROLE_INTERNAL";
    private static final String PRINCIPAL = "medraw-sync";
    private final byte[] secret;

    public InternalSecretFilter(String secret) {
        this.secret = secret.getBytes(StandardCharsets.UTF_8);
    }

    public static boolean isInternal(org.springframework.security.core.Authentication a) {
        return a != null && a.getAuthorities().stream().anyMatch(g -> ROLE.equals(g.getAuthority()));
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        String given = req.getHeader("X-Internal-Secret");
        if (given == null) {
            chain.doFilter(req, res);
            return;
        }
        if (!MessageDigest.isEqual(secret, given.getBytes(StandardCharsets.UTF_8))) {
            res.sendError(HttpServletResponse.SC_FORBIDDEN);
            return;
        }
        UUID org = null;
        String header = req.getHeader("X-Org-Id");
        if (header != null && !header.isBlank()) {
            try {
                org = UUID.fromString(header);
            } catch (IllegalArgumentException e) {
                res.sendError(HttpServletResponse.SC_BAD_REQUEST);
                return;
            }
        }
        try {
            SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(
                    PRINCIPAL, null, List.of(new SimpleGrantedAuthority(ROLE))));
            TenantContext.set(org);
            chain.doFilter(req, res);
        } finally {
            TenantContext.clear();
        }
    }
}
