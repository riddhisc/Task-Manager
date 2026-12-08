#!/usr/bin/env bash
# TaskMe one-shot setup for a fresh Ubuntu 22.04 / 24.04 server (Oracle Cloud Always Free, or any small VPS).
# Run as the normal user (e.g. "ubuntu"), NOT root:   bash Task-Manager/deploy/oracle-setup.sh
# Safe to run again: it updates the code and keeps your .env and database.
set -euo pipefail

REPO_URL="${REPO_URL:-https://github.com/riddhisc/Task-Manager.git}"
APP_DIR="${APP_DIR:-$HOME/Task-Manager}"
DATA_DIR="/var/lib/taskme"
APP_USER="$(id -un)"
export DEBIAN_FRONTEND=noninteractive

say() { printf '\n\033[1;35m==> %s\033[0m\n' "$*"; }

if [ "$(id -u)" -eq 0 ]; then
  echo "Please run this as the normal user (for example 'ubuntu'), not as root. It uses sudo where needed."
  exit 1
fi

say "1/9  Installing system packages"
sudo apt-get update -y
sudo apt-get install -y git curl ca-certificates gnupg build-essential python3 sqlite3 openssl \
  iptables-persistent debian-keyring debian-archive-keyring apt-transport-https

say "2/9  Swap space (needed to build on small servers)"
mem_mb="$(awk '/MemTotal/ {print int($2/1024)}' /proc/meminfo)"
if [ "$mem_mb" -lt 2000 ] && [ ! -f /swapfile ]; then
  sudo fallocate -l 2G /swapfile
  sudo chmod 600 /swapfile
  sudo mkswap /swapfile
  sudo swapon /swapfile
  echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab >/dev/null
  echo "Added a 2 GB swap file."
else
  echo "Not needed (${mem_mb} MB RAM)."
fi

say "3/9  Node.js 22"
if ! command -v node >/dev/null 2>&1 || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 20 ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
  sudo apt-get install -y nodejs
fi
node -v

say "4/9  Getting the code"
if [ -d "$APP_DIR/.git" ]; then
  git -C "$APP_DIR" pull --ff-only
else
  git clone "$REPO_URL" "$APP_DIR"
fi

say "5/9  Installing dependencies and building the web app (a few minutes)"
cd "$APP_DIR"
npm install
npm run build

say "6/9  Settings (server/.env) and data folder"
PUBLIC_IP="$(curl -fsS https://api.ipify.org || curl -fsS https://ifconfig.me)"
DOMAIN="${DOMAIN:-${PUBLIC_IP//./-}.sslip.io}"   # free name that points at your IP, e.g. 129-154-1-2.sslip.io
sudo mkdir -p "$DATA_DIR"
sudo chown "$APP_USER":"$APP_USER" "$DATA_DIR"
ENV_FILE="$APP_DIR/server/.env"
if [ ! -f "$ENV_FILE" ]; then
  GMAIL=""; GPASS=""
  read -r -p "Gmail address for sending reminders (press Enter to skip for now): " GMAIL || true
  if [ -n "$GMAIL" ]; then
    read -r -s -p "Gmail App Password (16 characters; typing is hidden): " GPASS || true
    echo
    GPASS="${GPASS// /}"
  fi
  ( umask 077
    cat > "$ENV_FILE" <<ENVEOF
PORT=5000
NODE_ENV=production
JWT_SECRET=$(openssl rand -hex 48)
CLIENT_URL=https://$DOMAIN
DB_FILE=$DATA_DIR/taskme.db
TRUST_PROXY=1
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=$GMAIL
SMTP_PASS=$GPASS
EMAIL_FROM=${GMAIL:+TaskMe <$GMAIL>}
ENVEOF
  )
  echo "Created $ENV_FILE"
else
  echo "Keeping your existing $ENV_FILE"
fi

say "7/9  Running TaskMe in the background (restarts by itself)"
sudo tee /etc/systemd/system/taskme.service >/dev/null <<UNITEOF
[Unit]
Description=TaskMe
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=$APP_USER
WorkingDirectory=$APP_DIR/server
ExecStart=$(command -v node) src/index.js
Environment=NODE_ENV=production
Restart=always
RestartSec=5
NoNewPrivileges=true

[Install]
WantedBy=multi-user.target
UNITEOF
sudo systemctl daemon-reload
sudo systemctl enable taskme >/dev/null
sudo systemctl restart taskme
for i in $(seq 1 30); do
  if curl -fsS http://localhost:5000/api/health >/dev/null 2>&1; then echo "TaskMe is running."; break; fi
  sleep 1
  if [ "$i" -eq 30 ]; then echo "TaskMe did not start. Look at:  journalctl -u taskme -n 50"; exit 1; fi
done

say "8/9  HTTPS with Caddy and opening ports 80 and 443"
if ! command -v caddy >/dev/null 2>&1; then
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list >/dev/null
  sudo apt-get update -y
  sudo apt-get install -y caddy
fi
sudo tee /etc/caddy/Caddyfile >/dev/null <<CADDYEOF
$DOMAIN {
	encode gzip
	reverse_proxy localhost:5000
}
CADDYEOF
sudo systemctl enable caddy >/dev/null
sudo systemctl restart caddy
# Oracle's Ubuntu images block everything except SSH in the server's own firewall.
for port in 80 443; do
  sudo iptables -C INPUT -p tcp --dport "$port" -j ACCEPT 2>/dev/null || sudo iptables -I INPUT 1 -p tcp --dport "$port" -j ACCEPT
done
sudo netfilter-persistent save >/dev/null

say "9/9  Daily database backup (kept 14 days)"
sudo tee /usr/local/bin/taskme-backup >/dev/null <<BACKUPEOF
#!/bin/sh
set -e
mkdir -p $DATA_DIR/backups
sqlite3 $DATA_DIR/taskme.db ".backup '$DATA_DIR/backups/taskme-\$(date +%F).db'"
find $DATA_DIR/backups -name 'taskme-*.db' -mtime +14 -delete
BACKUPEOF
sudo chmod +x /usr/local/bin/taskme-backup
echo "17 3 * * * $APP_USER /usr/local/bin/taskme-backup" | sudo tee /etc/cron.d/taskme-backup >/dev/null

cat <<DONE

------------------------------------------------------------
 TaskMe is installed.

 Your address:   https://$DOMAIN
 (The first visit can take up to a minute while the HTTPS certificate is issued.)

 Next:
  1. Open the address, click "Sign up" and create YOUR account.
  2. Then close sign-ups:
       echo "ALLOW_SIGNUP=false" >> $ENV_FILE && sudo systemctl restart taskme
  3. Settings -> Notifications -> "Send test email".

 Handy commands:
   Logs:     journalctl -u taskme -f
   Update:   bash $APP_DIR/deploy/update.sh
   Edit settings: nano $ENV_FILE   (then: sudo systemctl restart taskme)
------------------------------------------------------------
DONE
