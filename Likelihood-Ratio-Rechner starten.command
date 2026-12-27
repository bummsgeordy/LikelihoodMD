#!/bin/zsh
set -e

APP_DIR="${0:A:h}"
PORT="${LIKELIHOOD_RATIO_PORT:-5174}"

cd "$APP_DIR"

show_error() {
  /usr/bin/osascript -e "display dialog \"$1\" buttons {\"OK\"} default button \"OK\" with icon caution" >/dev/null 2>&1 || true
  echo "$1"
}

if ! command -v npm >/dev/null 2>&1; then
  show_error "npm fehlt. Bitte Node.js 26 LTS mit npm installieren."
  exit 1
fi

if [[ "$PORT" != <1024-65535> ]]; then
  show_error "Bitte einen lokalen Port zwischen 1024 und 65535 wählen."
  exit 1
fi

echo "Aktualisiere die lokale Version..."
if ! npm ls --depth=0 --include=dev --silent >/dev/null 2>&1; then
  npm ci --include=dev --ignore-scripts --no-audit --prefer-offline
fi
npm run build
echo "Dieses Terminalfenster offen lassen, solange du die App benutzt."
echo "Zum Beenden: Ctrl-C drücken oder dieses Fenster schließen."
exec npm run preview -- --host 127.0.0.1 --port "$PORT" --strictPort --open
