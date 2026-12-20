package com.zenohosp.medraw.security;

import com.zenohosp.medraw.integration.auth.AuthException;
import com.zenohosp.medraw.integration.auth.AuthPrincipal;
import com.zenohosp.medraw.integration.auth.IdentityProvider;
import com.zenohosp.medraw.tenant.TenantContext;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

/** Bearer token → principal + tenant for this request; both cleared when the request ends. Skipped for internal callers. */
public class JwtAuthFilter extends OncePerRequestFilter {

    private final IdentityProvider identity;

    public JwtAuthFilter(IdentityProvider identity) {
        this.identity = identity;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        if (InternalSecretFilter.isInternal(SecurityContextHolder.getContext().getAuthentication())) {
            chain.doFilter(req, res);
            return;
        }
        String header = req.getHeader("Authorization");
        try {
            if (header != null && header.startsWith("Bearer ")) {
                try {
                    AuthPrincipal p = identity.verifyAccessToken(header.substring(7));
                    var auth = new UsernamePasswordAuthenticationToken(p, null,
                            List.of(new SimpleGrantedAuthority("ROLE_" + p.role().name().toUpperCase())));
                    SecurityContextHolder.getContext().setAuthentication(auth);
                    TenantContext.set(p.orgId());
                } catch (AuthException e) {
                    SecurityContextHolder.clearContext();
                }
            }
            chain.doFilter(req, res);
        } finally {
            TenantContext.clear();
        }
    }
}
