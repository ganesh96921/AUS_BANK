//package com.ausbank.security;
//
//import io.jsonwebtoken.Claims;
//import io.jsonwebtoken.JwtException;
//import io.jsonwebtoken.Jwts;
//import io.jsonwebtoken.SignatureAlgorithm;
//import io.jsonwebtoken.security.Keys;
//import org.springframework.beans.factory.annotation.Value;
//import org.springframework.stereotype.Service;
//
//import javax.crypto.SecretKey;
//import java.nio.charset.StandardCharsets;
//import java.time.Instant;
//import java.util.Date;
//
//@Service
//public class JwtService {
//
//    private final SecretKey key;
//    private final long expirationMs;
//
//    public JwtService(@Value("${app.jwt.secret}") String secret,
//                      @Value("${app.jwt.expiration-ms}") long expirationMs) {
//        // HMAC-SHA256 requires a key of at least 32 bytes.
//        this.key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
//        this.expirationMs = expirationMs;
//    }
//
//    public String generateToken(String subject, String role) {
//        return generateToken(subject, role, 0);
//    }
//
//    public String generateToken(String subject, String role, int tokenVersion) {
//        Instant now = Instant.now();
//        return Jwts.builder()
//                .setSubject(subject)
//                .claim("role", role)
//                .claim("tv", tokenVersion)
//                .setIssuedAt(Date.from(now))
//                .setExpiration(Date.from(now.plusMillis(expirationMs)))
//                .signWith(key, SignatureAlgorithm.HS256)
//                .compact();
//    }
//
//    public String extractSubject(String token) {
//        return parse(token).getSubject();
//    }
//
//    /** The account role (CUSTOMER / EMPLOYEE / ADMIN) baked into the token. */
//    public String extractRole(String token) {
//        return parse(token).get("role", String.class);
//    }
//
//    /** The token version, used to revoke every outstanding token when an account is blocked. */
//    public Integer extractTokenVersion(String token) {
//        return parse(token).get("tv", Integer.class);
//    }
//
//    public boolean isValid(String token) {
//        try {
//            parse(token);
//            return true;
//        } catch (JwtException | IllegalArgumentException ex) {
//            return false;
//        }
//    }
//
//    private Claims parse(String token) {
//        return Jwts.parserBuilder()
//                .setSigningKey(key)
//                .build()
//                .parseClaimsJws(token)
//                .getBody();
//    }
//}

package com.ausbank.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.SignatureAlgorithm;
import io.jsonwebtoken.security.Keys;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;

@Service
public class JwtService {

    private final SecretKey key;
    private final long expirationMs;

    public JwtService(
            @Value("${app.jwt.secret}") String secret,
            @Value("${app.jwt.expiration-ms}") long expirationMs) {

        if (secret == null || secret.getBytes(StandardCharsets.UTF_8).length < 32) {
            throw new IllegalArgumentException(
                "JWT secret must contain at least 32 bytes"
            );
        }

        this.key = Keys.hmacShaKeyFor(
            secret.getBytes(StandardCharsets.UTF_8)
        );

        this.expirationMs = expirationMs;
    }

    public String generateToken(String subject, String role) {
        return generateToken(subject, role, 0);
    }

    public String generateToken(
            String subject, String role, int tokenVersion) {

        Instant now = Instant.now();

        return Jwts.builder()
                .setSubject(subject)
                .claim("role", role)
                .claim("tv", tokenVersion)
                .setIssuedAt(Date.from(now))
                .setExpiration(Date.from(now.plusMillis(expirationMs)))
                .signWith(key, SignatureAlgorithm.HS256)
                .compact();
    }

    public String extractSubject(String token) {
        return parse(token).getSubject();
    }

    public String extractRole(String token) {
        return parse(token).get("role", String.class);
    }

    public Integer extractTokenVersion(String token) {
        return parse(token).get("tv", Integer.class);
    }

    public boolean isValid(String token) {
        try {
            parse(token);
            return true;
        } catch (JwtException | IllegalArgumentException ex) {
            return false;
        }
    }

    private Claims parse(String token) {
        return Jwts.parserBuilder()
                .setSigningKey(key)
                .build()
                .parseClaimsJws(token)
                .getBody();
    }
}
