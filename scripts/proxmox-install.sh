#!/usr/bin/env bash
# Mogul auf einem Proxmox-Server installieren – ein Befehl in der Proxmox-Shell genügt:
#   bash -c "$(curl -fsSL https://raw.githubusercontent.com/Justui-Codes/mogul/main/scripts/proxmox-install.sh)"
# Legt einen kleinen Debian-Container an, installiert das Spiel als Dienst (startet automatisch)
# und holt sich alle 5 Minuten neue Updates von GitHub.
set -euo pipefail

REPO="https://github.com/Justui-Codes/mogul"
PORT="${MOGUL_PORT:-3000}"
HOSTNAME_CT="${MOGUL_HOSTNAME:-mogul}"

say() { echo -e "\n\033[1;33m🎲 $*\033[0m"; }
die() { echo -e "\n\033[1;31m✗ $*\033[0m"; exit 1; }

# Installation im Container bzw. auf dem Server (Debian/Ubuntu)
install_inner() { cat <<'INNER'
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive LANG=C.UTF-8 LC_ALL=C.UTF-8
step() { echo "   … $*"; }
step "Pakete aktualisieren (1/5)"
apt-get update -qq 2>/dev/null
apt-get install -y -qq curl git ca-certificates gnupg >/dev/null 2>&1
if ! command -v node >/dev/null; then
  step "Node.js herunterladen (2/5) – das dauert am längsten, bitte nicht abbrechen"
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash - >/dev/null 2>&1
  apt-get install -y -qq nodejs >/dev/null 2>&1
fi
step "Node.js $(node --version) ist da (3/5)"
useradd -r -m -d /opt/mogul-home -s /usr/sbin/nologin mogul 2>/dev/null || true
step "Mogul von GitHub holen (4/5)"
[ -d /opt/mogul/.git ] || { rm -rf /opt/mogul; git clone -q "$REPO" /opt/mogul; }
mkdir -p /opt/mogul-data
cd /opt/mogul && npm install --omit=dev --silent --no-audit --no-fund
step "Dienst einrichten (5/5)"
chown -R mogul:mogul /opt/mogul /opt/mogul-data

[ -f /etc/mogul.env ] || cat > /etc/mogul.env <<EOF
PORT=$PORT
DATA_DIR=/opt/mogul-data
RESTORE_SECRET=$SECRET
EOF
chmod 600 /etc/mogul.env

cat > /etc/systemd/system/mogul.service <<'EOF'
[Unit]
Description=Mogul Spiel-Server
After=network-online.target
Wants=network-online.target

[Service]
User=mogul
WorkingDirectory=/opt/mogul
EnvironmentFile=/etc/mogul.env
ExecStart=/usr/bin/node server.js
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
EOF

# Automatische Updates: neue Version von GitHub holen und Server neu starten
cat > /usr/local/bin/mogul-update <<'EOF'
#!/usr/bin/env bash
set -e
cd /opt/mogul
sudo_u() { runuser -u mogul -- "$@"; }
sudo_u git fetch -q origin main
if [ "$1" = "force" ] || [ "$(sudo_u git rev-parse HEAD)" != "$(sudo_u git rev-parse origin/main)" ]; then
  sudo_u git reset -q --hard origin/main
  sudo_u npm install --omit=dev --silent
  systemctl restart mogul
  echo "Mogul aktualisiert auf $(sudo_u git log -1 --format='%h %s')"
fi
EOF
chmod +x /usr/local/bin/mogul-update

cat > /etc/systemd/system/mogul-update.service <<'EOF'
[Unit]
Description=Mogul Update von GitHub
[Service]
Type=oneshot
ExecStart=/usr/local/bin/mogul-update
EOF
cat > /etc/systemd/system/mogul-update.timer <<'EOF'
[Unit]
Description=Mogul alle 5 Minuten auf Updates prüfen
[Timer]
OnBootSec=2min
OnUnitActiveSec=5min
[Install]
WantedBy=timers.target
EOF

systemctl daemon-reload
systemctl enable -q --now mogul mogul-update.timer
INNER
}

# Kein Proxmox? Dann direkt auf diesem Rechner installieren (Debian/Ubuntu, als root).
if ! command -v pct >/dev/null; then
  [ "$(id -u)" = 0 ] || die "Bitte als root ausführen (z. B. mit »sudo -i« vorher)."
  command -v apt-get >/dev/null || die "Dieses Skript braucht Proxmox oder Debian/Ubuntu."
  if [ -d /opt/mogul/.git ]; then
    say "Mogul ist hier schon installiert – ich aktualisiere nur das Spiel."
    /usr/local/bin/mogul-update force
  else
    say "Kein Proxmox gefunden – installiere Mogul direkt auf diesem Server (dauert 2–4 Minuten) …"
    command -v openssl >/dev/null || { apt-get update -qq; apt-get install -y -qq openssl >/dev/null; }
    SECRET=$(openssl rand -hex 32)
    install_inner | env REPO="$REPO" PORT="$PORT" SECRET="$SECRET" bash -s
  fi
  sleep 3
  curl -fs "http://localhost:$PORT/api/ping" >/dev/null && say "✅ Fertig! Mogul läuft auf Port $PORT." || say "⚠️  Server antwortet noch nicht. Prüfen mit:  journalctl -u mogul -n 30"
  echo "   Öffentlich erreichbar machen (ohne Portfreigabe):"
  echo "   bash -c \"\$(curl -fsSL https://raw.githubusercontent.com/Justui-Codes/mogul/main/scripts/tailscale-funnel.sh)\""
  exit 0
fi

# Schon installiert? Dann nur aktualisieren.
EXIST=$(pct list | awk -v n="$HOSTNAME_CT" '$NF==n {print $1}' | head -1 || true)
ID=""
if [ -n "$EXIST" ]; then
  pct start "$EXIST" 2>/dev/null || true
  sleep 3
  if pct exec "$EXIST" -- test -x /usr/local/bin/mogul-update; then
    say "Container »$HOSTNAME_CT« (ID $EXIST) gibt es schon – ich aktualisiere nur das Spiel."
    pct exec "$EXIST" -- bash -c "/usr/local/bin/mogul-update force"
    IP=$(pct exec "$EXIST" -- hostname -I | awk '{print $1}')
    say "Fertig! Spiel: http://$IP:$PORT"
    exit 0
  fi
  say "Container »$HOSTNAME_CT« (ID $EXIST) ist noch nicht fertig eingerichtet – ich mache dort weiter."
  ID="$EXIST"
fi

if [ -z "$ID" ]; then
say "Suche Debian-12-Vorlage …"
pveam update >/dev/null
TPL=$(pveam available --section system | awk '/debian-12-standard/ {print $2}' | sort -V | tail -1)
[ -n "$TPL" ] || die "Keine Debian-12-Vorlage gefunden."
TSTORE=$(pvesm status --content vztmpl | awk 'NR>1 {print $1; exit}')
[ -n "$TSTORE" ] || die "Kein Speicher für Vorlagen gefunden (Inhalt »Container template«)."
pveam list "$TSTORE" | grep -q "$TPL" || { say "Lade $TPL herunter …"; pveam download "$TSTORE" "$TPL" >/dev/null; }

RSTORE=$(pvesm status --content rootdir | awk 'NR>1 {print $1}' | grep -m1 -x 'local-lvm' || pvesm status --content rootdir | awk 'NR>1 {print $1; exit}')
[ -n "$RSTORE" ] || die "Kein Speicher für Container gefunden."
BRIDGE=$(ip -o link show type bridge | awk -F': ' '{print $2}' | grep -m1 -x 'vmbr0' || ip -o link show type bridge | awk -F': ' '{print $2; exit}')
ID=$(pvesh get /cluster/nextid)

say "Lege Container $ID (»$HOSTNAME_CT«) an – Speicher $RSTORE, Netz $BRIDGE …"
pct create "$ID" "$TSTORE:vztmpl/$TPL" \
  --hostname "$HOSTNAME_CT" --cores 1 --memory 512 --swap 512 \
  --rootfs "$RSTORE:8" --net0 "name=eth0,bridge=$BRIDGE,ip=dhcp" \
  --unprivileged 1 --features nesting=1 --onboot 1 --start 1 >/dev/null
fi

say "Warte auf Netzwerk …"
for i in $(seq 1 60); do pct exec "$ID" -- bash -c "getent hosts deb.debian.org >/dev/null" 2>/dev/null && break; sleep 2; done

SECRET=$(openssl rand -hex 32)
say "Installiere Node.js und das Spiel (dauert 2–5 Minuten – bitte warten, nicht abbrechen) …"
install_inner | pct exec "$ID" -- env LANG=C.UTF-8 LC_ALL=C.UTF-8 REPO="$REPO" PORT="$PORT" SECRET="$SECRET" bash -s

sleep 3
IP=$(pct exec "$ID" -- hostname -I | awk '{print $1}')
pct exec "$ID" -- curl -fs "http://localhost:$PORT/api/ping" >/dev/null && OK=1 || OK=0
echo
if [ "$OK" = 1 ]; then
  say "✅ Fertig! Mogul läuft im Container $ID."
else
  say "⚠️  Installiert, aber der Server antwortet noch nicht. Prüfen mit:  pct exec $ID -- journalctl -u mogul -n 30"
fi
echo "   Im WLAN am iPad öffnen:  http://$IP:$PORT"
echo "   Updates kommen automatisch alle 5 Minuten von GitHub."
echo "   Öffentlich erreichbar machen (ohne Portfreigabe):  bash -c \"\$(curl -fsSL https://raw.githubusercontent.com/Justui-Codes/mogul/main/scripts/tailscale-funnel.sh)\""
echo "   Tipp: In der FritzBox diesem Gerät (»$HOSTNAME_CT«) immer dieselbe IP geben (Heimnetz → Netzwerk → Gerät bearbeiten)."
