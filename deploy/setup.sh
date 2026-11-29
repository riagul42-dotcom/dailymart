#!/usr/bin/env bash
# Daily Mart VPS setup — run on a fresh Ubuntu VM (22.04/24.04, x86 or ARM).
# Usage:  bash setup.sh /path/to/dailymart   (or run after files are already in /opt/dailymart)
set -e

APP_DIR=/opt/dailymart
PORT=3000

echo "==> Installing Node.js 22"
if ! command -v node >/dev/null 2>&1; then
  cd /tmp
  curl -fsSL https://nodejs.org/dist/v22.20.0/node-v22.20.0-linux-$(uname -m | sed 's/x86_64/x64/;s/aarch64/arm64/').tar.xz -o node.tar.xz
  sudo tar -xJf node.tar.xz -C /usr/local --strip-components=1
  rm node.tar.xz
fi
node -v && npm -v

echo "==> Preparing app directory"
sudo mkdir -p "$APP_DIR"
if [ -d "$1" ] && [ "$1" != "$APP_DIR" ]; then
  sudo rsync -a --delete --exclude node_modules --exclude '.git' "$1"/ "$APP_DIR"/
fi
cd "$APP_DIR"

echo "==> Installing dependencies"
sudo npm install --omit=dev

echo "==> Creating systemd service"
sudo tee /etc/systemd/system/dailymart.service >/dev/null <<EOF
[Unit]
Description=Daily Mart e-commerce
After=network.target

[Service]
Type=simple
WorkingDirectory=$APP_DIR
ExecStart=/usr/local/bin/node server.js
Restart=always
RestartSec=3
Environment=NODE_ENV=production PORT=$PORT
User=$SUDO_USER
Group=$SUDO_USER

[Install]
WantedBy=multi-user.target
EOF

echo "==> Firewall"
sudo ufw allow $PORT/tcp >/dev/null 2>&1 || true

echo "==> Starting service"
sudo systemctl daemon-reload
sudo systemctl enable --now dailymart
sleep 2
systemctl is-active dailymart && echo "Daily Mart is running on port $PORT"
echo "Done. Open http://<server-ip>:$PORT in your browser."
