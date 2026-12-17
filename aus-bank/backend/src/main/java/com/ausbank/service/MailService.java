package com.ausbank.service;

import jakarta.mail.internet.MimeMessage;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;

/**
 * Sends the transactional AUS BANK emails (OTP, login alert, password reset) over
 * Gmail SMTP. Credentials are read from the environment and never leave the backend.
 * <p>
 * When no SMTP username is configured (local development) the message is logged to
 * the server console instead of being emailed, so the flows stay testable.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class MailService {

    private static final DateTimeFormatter STAMP =
            DateTimeFormatter.ofPattern("dd MMM yyyy, hh:mm a").withZone(ZoneId.systemDefault());

    private final JavaMailSender mailSender;

    @Value("${spring.mail.username:}")
    private String username;

    @Value("${app.mail.from:no-reply@ausbank.in}")
    private String fromAddress;

    @Value("${app.mail.from-name:AUS BANK}")
    private String fromName;

    public boolean isEnabled() {
        return StringUtils.hasText(username);
    }

    public boolean sendOtp(String to, String code, String purpose) {
        String subject = switch (purpose) {
            case "REGISTER" -> "AUS BANK – Account Verification Code";
            case "PASSWORD_RESET" -> "AUS BANK – Password Reset Code";
            case "PROFILE_CHANGE" -> "AUS BANK – Confirm Your Profile Change";
            default -> "AUS BANK – Login Verification Code";
        };
        String intro = switch (purpose) {
            case "PASSWORD_RESET" -> "We received a request to reset your AUS BANK password. Use the code below to continue.";
            case "PROFILE_CHANGE" -> "We received a request to change a sensitive detail on your AUS BANK profile. Use the code below to confirm it.";
            default -> "Use the verification code below to complete your sign-in.";
        };
        String body = "Hello,\n\n"
                + "Your AUS BANK verification code is: " + code + "\n\n"
                + "This OTP is valid for 5 minutes. Please do not share it with anyone.\n\n"
                + "Thank you,\n"
                + "AUS BANK Security Team.";
        return send(to, subject, intro, otpBlock(code), body);
    }

    public boolean sendPasswordReset(String to, String code) {
        return sendOtp(to, code, "PASSWORD_RESET");
    }

    public boolean sendPasswordResetConfirmation(String to, String name) {
        String subject = "AUS BANK – Password Reset Successful";
        String intro = "Hello " + name + ", your AUS BANK password has been changed successfully.";
        String body = "Hello " + name + ",\n\n"
                + "Your AUS BANK password has been reset successfully on " + STAMP.format(Instant.now()) + ".\n\n"
                + "If you did not make this change, please contact our support team immediately and reset your password.\n\n"
                + "Thank you,\n"
                + "AUS BANK Security Team.";
        return send(to, subject, intro, null, body);
    }

    public boolean sendLoginAlert(String to, String name, String accountType, Instant when) {
        String subject = "AUS BANK – Successful Login Alert";
        String whenText = STAMP.format(when);
        String intro = "Hello " + name + ", a successful login was recorded on your AUS BANK account.";
        String body = "Hello " + name + ",\n\n"
                + "A successful login to your AUS BANK account was recorded.\n\n"
                + "Account name:  " + name + "\n"
                + "Account type:  " + accountType + "\n"
                + "Date & time:   " + whenText + "\n\n"
                + "Security notification: If this was you, no action is needed. If you do not recognise this "
                + "login, please change your password immediately and contact our support team so we can secure "
                + "your account.\n\n"
                + "Thank you,\n"
                + "AUS BANK Security Team.";
        return send(to, subject, intro, detailsBlock(name, accountType, whenText), body);
    }

    /* --------------------------------- internals -------------------------------- */

    /**
     * Sends the email. Returns true when the message was delivered to the SMTP
     * server, false when delivery is disabled or failed. This never throws — a
     * mail outage must never block the sign-in / registration flow.
     */
    private boolean send(String to, String subject, String intro, String htmlBlock, String plainBody) {
        if (!isEnabled()) {
            log.warn("[AUS BANK mail disabled] -> {} | {} | {}", to, subject, plainBody.replace("\n", " "));
            return false;
        }
        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, StandardCharsets.UTF_8.name());
            helper.setFrom(fromAddress, fromName);
            helper.setTo(to);
            helper.setSubject(subject);
            helper.setText(plainBody, wrapHtml(subject, intro, htmlBlock));
            mailSender.send(message);
            return true;
        } catch (MailException | jakarta.mail.MessagingException | java.io.UnsupportedEncodingException ex) {
            log.error("Failed to send AUS BANK email to {}: {}", to, ex.getMessage());
            return false;
        }
    }

    private String wrapHtml(String heading, String intro, String block) {
        return "<div style=\"font-family:Arial,Helvetica,sans-serif;background:#F4F6FB;padding:24px;\">"
                + "<div style=\"max-width:560px;margin:0 auto;background:#ffffff;border-radius:14px;overflow:hidden;"
                + "border:1px solid #E6EAF2;\">"
                + "<div style=\"background:#0B2545;padding:22px 28px;color:#ffffff;font-size:20px;font-weight:800;"
                + "letter-spacing:0.06em;\">AUS BANK</div>"
                + "<div style=\"padding:28px;\">"
                + "<h2 style=\"margin:0 0 10px;color:#0B2545;font-size:18px;\">" + heading + "</h2>"
                + "<p style=\"margin:0 0 18px;color:#42526B;font-size:14px;line-height:1.6;\">" + intro + "</p>"
                + (block == null ? "" : block)
                + "<p style=\"margin:18px 0 0;color:#8A94A6;font-size:12px;line-height:1.6;\">"
                + "This is an automated security message from AUS BANK. Please do not reply.</p>"
                + "</div></div></div>";
    }

    private String otpBlock(String code) {
        return "<div style=\"text-align:center;margin:8px 0 6px;\">"
                + "<span style=\"display:inline-block;font-size:34px;font-weight:800;letter-spacing:0.35em;"
                + "color:#0B2545;background:#F0F4FB;border-radius:12px;padding:14px 10px 14px 24px;\">"
                + code + "</span></div>";
    }

    private String detailsBlock(String name, String accountType, String when) {
        return "<table style=\"width:100%;border-collapse:collapse;font-size:14px;color:#0B2545;\">"
                + row("Account name", name)
                + row("Account type", accountType)
                + row("Date & time", when)
                + "</table>";
    }

    private String row(String label, String value) {
        return "<tr><td style=\"padding:8px 0;color:#8A94A6;\">" + label + "</td>"
                + "<td style=\"padding:8px 0;text-align:right;font-weight:700;\">" + value + "</td></tr>";
    }
}
