package com.ausbank.security;

import com.ausbank.model.AppUser;
import com.ausbank.repository.AppUserRepository;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.lang.NonNull;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;

/**
 * Reads the {@code Authorization: Bearer <token>} header, validates the JWT and
 * populates the security context. Invalid or missing tokens simply fall through;
 * the entry point then returns 401 for protected endpoints.
 * <p>
 * The account is re-checked on every request so that blocking an administrator
 * (or bumping the token version) immediately invalidates their live sessions.
 */
@Component
@RequiredArgsConstructor
public class JwtAuthFilter extends OncePerRequestFilter {

    private static final String BEARER_PREFIX = "Bearer ";

    private final JwtService jwtService;
    private final AppUserRepository userRepository;

    @Override
    protected void doFilterInternal(@NonNull HttpServletRequest request,
                                    @NonNull HttpServletResponse response,
                                    @NonNull FilterChain filterChain) throws ServletException, IOException {
        String header = request.getHeader("Authorization");
        if (header != null && header.startsWith(BEARER_PREFIX)) {
            String token = header.substring(BEARER_PREFIX.length()).trim();
            if (jwtService.isValid(token)) {
                authenticate(request, token);
            }
        }
        filterChain.doFilter(request, response);
    }

    private void authenticate(HttpServletRequest request, String token) {
        String subject = jwtService.extractSubject(token);
        if (subject == null) {
            return;
        }
        AppUser user = userRepository.findById(subject).orElse(null);
        if (user == null || !"ACTIVE".equals(user.getStatus())) {
            // Deleted, suspended, pending or blocked accounts never authenticate.
            return;
        }
        Integer tokenVersion = jwtService.extractTokenVersion(token);
        int version = tokenVersion == null ? 0 : tokenVersion;
        if (version != user.getTokenVersion()) {
            // The token was issued before the account was blocked / re-activated.
            return;
        }
        String role = user.getRole() == null ? jwtService.extractRole(token) : user.getRole();
        var authority = new SimpleGrantedAuthority("ROLE_" + (role == null ? "USER" : role));
        var authentication = new UsernamePasswordAuthenticationToken(subject, null, List.of(authority));
        authentication.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
        SecurityContextHolder.getContext().setAuthentication(authentication);
    }
}
