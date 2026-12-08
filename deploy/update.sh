#!/usr/bin/env bash
# Pull the latest code from GitHub, rebuild and restart TaskMe.
set -euo pipefail
APP_DIR="${APP_DIR:-$HOME/Task-Manager}"
cd "$APP_DIR"
git pull --ff-only
npm install
npm run build
sudo systemctl restart taskme
echo "Updated and restarted."
