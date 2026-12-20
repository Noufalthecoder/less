package com.zenohosp.medraw.config;

import com.zenohosp.medraw.integration.auth.IdentityProvider;
import com.zenohosp.medraw.security.InternalSecretFilter;
import com.zenohosp.medraw.security.JwtAuthFilter;
import com.zenohosp.medraw.security.RequestSizeFilter;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

@Configuration
public class SecurityConfig {

    @Bean
    SecurityFilterChain filterChain(HttpSecurity http, IdentityProvider identity, MedrawProperties props) throws Exception {
        http.csrf(c -> c.disable())
                .cors(c -> c.disable())
                .httpBasic(b -> b.disable())
                .formLogin(f -> f.disable())
                .logout(l -> l.disable())
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .headers(h -> h.frameOptions(f -> f.deny()))
                .authorizeHttpRequests(a -> a
                        .requestMatchers("/internal/**").hasAuthority(InternalSecretFilter.ROLE)
                        .requestMatchers("/api/auth/**", "/actuator/health", "/error").permitAll()
                        .requestMatchers("/api/**").authenticated()
                        .anyRequest().denyAll())
                .exceptionHandling(e -> e
                        .authenticationEntryPoint((req, res, ex) -> res.sendError(HttpServletResponse.SC_UNAUTHORIZED))
                        .accessDeniedHandler((req, res, ex) -> res.sendError(HttpServletResponse.SC_FORBIDDEN)))
                .addFilterBefore(new RequestSizeFilter(), UsernamePasswordAuthenticationFilter.class)
                .addFilterBefore(new InternalSecretFilter(props.internalSecret()), UsernamePasswordAuthenticationFilter.class)
                .addFilterBefore(new JwtAuthFilter(identity), UsernamePasswordAuthenticationFilter.class);
        return http.build();
    }
}
