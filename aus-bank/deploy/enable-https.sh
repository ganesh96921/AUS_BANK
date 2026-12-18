#!/usr/bin/env bash
#
# Enable HTTPS for the AUS BANK host with a free Let's Encrypt certificate.
#
# Run on the EC2 instance (Amazon Linux 2023) AFTER:
#   - the app is deployed by setup-ec2.sh, and
#   - DNS for $DOMAIN already points at this server's public IP.
#
# Usage:
#   sudo DOMAIN=ausbank.example.com EMAIL=you@example.com bash enable-https.sh
#
set -euo pipefail

DOMAIN="${DOMAIN:?Usage: sudo DOMAIN=host [EMAIL=you@example.com] bash enable-https.sh}"
EMAIL="${EMAIL:-}"

echo "==> [1/5] Installing Certbot (the Apache plugin pulls in mod_ssl)"
dnf install -y certbot python3-certbot-apache

echo "==> [2/5] Disabling the stock ssl.conf"
# mod_ssl ships /etc/httpd/conf.d/ssl.conf pointing at a snakeoil certificate
# that does not exist on Amazon Linux, which makes `httpd -t` fail.
if [ -f /etc/httpd/conf.d/ssl.conf ]; then
  mv /etc/httpd/conf.d/ssl.conf /etc/httpd/conf.d/ssl.conf.disabled
fi

echo "==> [3/5] Pointing the port-80 vhost ServerName at ${DOMAIN}"
CONF=/etc/httpd/conf.d/aus-bank.conf
if [ -f "$CONF" ]; then
  sed -i "s/^\([[:space:]]*\)ServerName .*/\1ServerName ${DOMAIN}/" "$CONF"
fi
httpd -t
systemctl reload httpd

echo "==> [4/5] Issuing the certificate and configuring the 443 vhost"
if [ -n "$EMAIL" ]; then
  CERTBOT_ARGS=(-m "$EMAIL" --no-eff-email)
else
  CERTBOT_ARGS=(--register-unsafely-without-email)
fi
certbot --apache -d "$DOMAIN" --non-interactive --agree-tos "${CERTBOT_ARGS[@]}" --redirect

# Certbot appends the HTTP->HTTPS RewriteCond/RewriteRule to the port-80 vhost,
# but RewriteEngine is only enabled inside <Directory>. Enable it in vhost scope
# once, otherwise the redirect rule is inert and port 80 keeps serving the app.
if [ -f "$CONF" ] && ! grep -q '^RewriteEngine On' "$CONF"; then
  sed -i 's|^RewriteCond %{SERVER_NAME}|RewriteEngine On\nRewriteCond %{SERVER_NAME}|' "$CONF"
fi

echo "==> [5/5] Validating, reloading and enabling auto-renewal"
httpd -t
systemctl reload httpd
systemctl enable --now certbot-renew.timer

echo "Done. HTTPS is live at https://${DOMAIN}"
