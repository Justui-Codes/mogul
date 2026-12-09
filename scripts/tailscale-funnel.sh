#!/usr/bin/env bash
# Mogul öffentlich erreichbar machen – ohne Portfreigabe im Router (z. B. bei Glasfaser/DS-Lite).
# Tailscale Funnel gibt dem Spiel eine feste https-Adresse wie  https://mogul.dein-name.ts.net
#
# In der Proxmox-Shell ausführen (oder direkt auf dem Server, auf dem Mogul läuft):
#   bash -c "$(curl -fsSL https://raw.githubusercontent.com/Justui-Codes/mogul/main/scripts/tailscale-funnel.sh)"
#
# Nur einschalten, ohne Funnel (nur für Geräte in deinem Tailnet):  MOGUL_FUNNEL=0 bash -c "…"
set -euo pipefail

PORT="${MOGUL_PORT:-3000}"
HOSTNAME_CT="${MOGUL_HOSTNAME:-mogul}"
FUNNEL="${MOGUL_FUNNEL:-1}"

say() { echo -e "\n\033[1;33m🎲 $*\033[0m"; }
die() { echo -e "\n\033[1;31m✗ $*\033[0m"; exit 1; }

inner() { cat <<'INNER'
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive
if ! command -v tailscale >/dev/null; then
  echo "Installiere Tailscale …"
  apt-get update -qq
  apt-get install -y -qq curl ca-certificates >/dev/null
  curl -fsSL https://tailscale.com/install.sh | sh >/dev/null
fi
# Ein Proxmox-Container hat meist kein /dev/net/tun. Dann läuft Tailscale im Userspace-Modus –
# für Funnel reicht das völlig.
if [ ! -c /dev/net/tun ]; then
  touch /etc/default/tailscaled
  if grep -q '^FLAGS=' /etc/default/tailscaled; then sed -i 's/^FLAGS=.*/FLAGS="--tun=userspace-networking"/' /etc/default/tailscaled
  else echo 'FLAGS="--tun=userspace-networking"' >> /etc/default/tailscaled; fi
fi
systemctl enable -q tailscaled
systemctl restart tailscaled
sleep 2
if ! tailscale status >/dev/null 2>&1; then
  echo
  echo "👉 Gleich erscheint ein Link. Öffne ihn und melde dich bei Tailscale an (dasselbe Konto wie auf deinen anderen Geräten)."
  tailscale up --hostname="$TSNAME"
fi
curl -fs "http://localhost:$PORT/api/ping" >/dev/null || echo "⚠️  Mogul antwortet auf Port $PORT gerade nicht – läuft der Dienst? (journalctl -u mogul -n 30)"
if [ "$FUNNEL" = 1 ]; then
  echo "Schalte Funnel für Port $PORT ein …"
  echo "(Falls ein Link zum Freischalten von HTTPS/Funnel erscheint: öffnen, bestätigen – das Skript macht dann von selbst weiter.)"
  tailscale funnel --bg "$PORT"
  URL=$(tailscale funnel status 2>/dev/null | grep -o 'https://[^ ]*' | head -1)
else
  tailscale serve --bg "$PORT"
  URL=$(tailscale serve status 2>/dev/null | grep -o 'https://[^ ]*' | head -1)
fi
echo "MOGUL_URL=${URL%/}"
INNER
}

run_here() { inner | env PORT="$PORT" TSNAME="$HOSTNAME_CT" FUNNEL="$FUNNEL" bash -s; }

if command -v pct >/dev/null; then
  ID=$(pct list | awk -v n="$HOSTNAME_CT" '$NF==n {print $1}' | head -1 || true)
  [ -n "$ID" ] || die "Kein Container »$HOSTNAME_CT« gefunden. Zuerst Mogul installieren (scripts/proxmox-install.sh)."
  pct start "$ID" 2>/dev/null || true
  say "Richte Tailscale im Container $ID (»$HOSTNAME_CT«) ein …"
  OUT=$(inner | pct exec "$ID" -- env PORT="$PORT" TSNAME="$HOSTNAME_CT" FUNNEL="$FUNNEL" bash -s | tee /dev/stderr)
else
  [ "$(id -u)" = 0 ] || die "Bitte als root ausführen (z. B. mit »sudo -i« vorher)."
  say "Richte Tailscale auf diesem Server ein …"
  OUT=$(run_here | tee /dev/stderr)
fi

URL=$(echo "$OUT" | grep '^MOGUL_URL=' | tail -1 | cut -d= -f2-)
echo
if [ -n "$URL" ]; then
  say "✅ Mogul ist jetzt erreichbar unter:  $URL"
  [ "$FUNNEL" = 1 ] && echo "   Diese Adresse funktioniert überall – auch für Freunde ohne Tailscale."
  echo "   Umzug von Render: In Render bei »Environment« die Variable MOVED_TO=$URL setzen –"
  echo "   dann landen alle, die die alte Adresse öffnen, automatisch hier."
else
  say "⚠️  Keine Adresse gefunden. Prüfen mit:  tailscale funnel status"
fi
