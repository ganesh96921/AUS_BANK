#!/usr/bin/env bash
#
# AUS BANK — one-shot setup for Amazon Linux 2023.
#
# Installs Apache httpd + Corretto 17 + PostgreSQL, publishes the built React
# app to /var/www/html, and runs the Spring Boot jar as the `aus-bank-backend`
# systemd service behind an Apache /api reverse proxy.
#
# Run on the EC2 instance, from the unpacked bundle directory:
#     sudo bash setup-ec2.sh
#
# Expects this layout:
#     ./setup-ec2.sh
#     ./apache/aus-bank.conf
#     ./systemd/aus-bank-backend.service
#     ./dist/                          <- built frontend
#     ./aus-bank-backend-1.0.0.jar     <- built backend
#
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DIST_DIR="${SCRIPT_DIR}/dist"
JAR_PATH="${SCRIPT_DIR}/aus-bank-backend-1.0.0.jar"

DB_NAME="ausbank"
DB_USER="ausbank"
DB_PASS="$(openssl rand -hex 16)"
JWT_SECRET="$(openssl rand -hex 32)"
APP_DIR="/opt/aus-bank"

[ -f "${JAR_PATH}" ] || { echo "ERROR: ${JAR_PATH} not found"; exit 1; }
[ -d "${DIST_DIR}" ] || { echo "ERROR: ${DIST_DIR} not found"; exit 1; }

echo "==> [1/8] Adding a 1 GB swap file (the instance has ~900 MB RAM)"
if ! swapon --show | grep -q .; then
  dd if=/dev/zero of=/swapfile bs=1M count=1024 status=none
  chmod 600 /swapfile
  mkswap /swapfile >/dev/null
  swapon /swapfile
  grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
  echo "    swap enabled"
else
  echo "    swap already present"
fi

echo "==> [2/8] Updating system packages"
dnf update -y

echo "==> [3/8] Installing Apache, Java 17 and PostgreSQL"
dnf install -y httpd java-17-amazon-corretto-headless postgresql15-server postgresql15

echo "==> [4/8] Initialising and starting PostgreSQL"
if [ ! -f /var/lib/pgsql/data/PG_VERSION ]; then
  postgresql-setup --initdb --unit postgresql
fi
systemctl enable --now postgresql

echo "==> [5/8] Creating database role and database"
sudo -u postgres psql -tAc "SELECT 1 FROM pg_roles WHERE rolname='${DB_USER}'" | grep -q 1 \
  || sudo -u postgres psql -c "CREATE ROLE ${DB_USER} LOGIN PASSWORD '${DB_PASS}';"
sudo -u postgres psql -tAc "SELECT 1 FROM pg_database WHERE datname='${DB_NAME}'" | grep -q 1 \
  || sudo -u postgres createdb -O "${DB_USER}" "${DB_NAME}"

echo "==> [6/8] Publishing the frontend to /var/www/html"
rm -rf /var/www/html/*
cp -r "${DIST_DIR}/." /var/www/html/
chown -R apache:apache /var/www/html
chmod -R 755 /var/www/html
restorecon -R /var/www/html || true

echo "==> [7/8] Installing the backend service"
id -u ausbank >/dev/null 2>&1 || useradd --system --no-create-home --shell /sbin/nologin ausbank
install -d -m 755 "${APP_DIR}" /etc/aus-bank
install -m 644 "${JAR_PATH}" "${APP_DIR}/$(basename "${JAR_PATH}")"
chown -R ausbank:ausbank "${APP_DIR}"

cat > /etc/aus-bank/backend.env <<EOF
SPRING_DATASOURCE_URL=jdbc:postgresql://localhost:5432/${DB_NAME}
SPRING_DATASOURCE_USERNAME=${DB_USER}
SPRING_DATASOURCE_PASSWORD=${DB_PASS}
APP_JWT_SECRET=${JWT_SECRET}
SMTP_USERNAME=
SMTP_PASSWORD=
APP_CORS_ALLOWED_ORIGINS=http://localhost
EOF
chmod 600 /etc/aus-bank/backend.env

install -m 644 "${SCRIPT_DIR}/systemd/aus-bank-backend.service" /etc/systemd/system/aus-bank-backend.service
systemctl daemon-reload
systemctl enable aus-bank-backend
systemctl restart aus-bank-backend

echo "==> [8/8] Configuring Apache"
install -m 644 "${SCRIPT_DIR}/apache/aus-bank.conf" /etc/httpd/conf.d/aus-bank.conf
# SELinux blocks outbound proxying by default — allow httpd to reach the backend.
setsebool -P httpd_can_network_connect on || true
httpd -t
systemctl enable httpd
systemctl restart httpd

echo
echo "=================================================================="
echo " Setup complete."
echo " DB password is stored in /etc/aus-bank/backend.env (root only)."
echo
echo " Verify with:"
echo "   systemctl status aus-bank-backend --no-pager"
echo "   systemctl status httpd --no-pager"
echo "   curl -s localhost/api/admin/departments | head -c 200; echo"
echo "   curl -sI localhost | head -n 1"
echo "=================================================================="
