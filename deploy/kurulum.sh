#!/usr/bin/env bash
# Taksi Transfer - Türkiye'deki bir Ubuntu sunucuya kurulum.
# Kullanım (sunucuda, kodun bulunduğu klasörde):
#   sudo bash deploy/kurulum.sh taksitransfer.com
# Ne yapar: Node.js kurar, uygulamayı /opt/taksi-transfer'e kopyalar, veriyi /var/lib/taksi-transfer'de tutar,
# uygulamayı her açılışta otomatik başlatır (systemd), Caddy ile ücretsiz HTTPS sertifikası alır, güvenlik duvarını açar.
# Gizli bilgiler (şifreler, anahtarlar) bu betiğe yazılmaz; kurulumdan sonra /etc/taksi-transfer.env dosyasına siz girersiniz.
set -euo pipefail

ALAN="${1:-}"
if [ -z "$ALAN" ]; then echo "Alan adını yazın: sudo bash deploy/kurulum.sh taksitransfer.com"; exit 1; fi
if [ "$(id -u)" -ne 0 ]; then echo "Bu betiği sudo ile çalıştırın."; exit 1; fi
KAYNAK="$(cd "$(dirname "$0")/.." && pwd)"
if [ ! -f "$KAYNAK/server.js" ]; then echo "server.js bulunamadı. Betiği kodun içindeki deploy klasöründen çalıştırın."; exit 1; fi

echo "== 1/7 Sistem güncelleniyor"
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y curl rsync git ca-certificates gnupg ufw debian-keyring debian-archive-keyring apt-transport-https

echo "== 2/7 Node.js 22 kuruluyor"
if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 18 ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
fi
node -v

echo "== 3/7 Kullanıcı ve klasörler"
id taksi >/dev/null 2>&1 || useradd --system --home /var/lib/taksi-transfer --shell /usr/sbin/nologin taksi
mkdir -p /opt/taksi-transfer /var/lib/taksi-transfer
rsync -a --delete --exclude .git --exclude node_modules --exclude data "$KAYNAK"/ /opt/taksi-transfer/ 2>/dev/null || { rm -rf /opt/taksi-transfer/*; cp -r "$KAYNAK"/. /opt/taksi-transfer/; rm -rf /opt/taksi-transfer/.git; }
chown -R root:root /opt/taksi-transfer
chown -R taksi:taksi /var/lib/taksi-transfer
chmod 700 /var/lib/taksi-transfer

echo "== 4/7 Ayar dosyası"
if [ ! -f /etc/taksi-transfer.env ]; then
  cat > /etc/taksi-transfer.env <<EOF
# Taksi Transfer ayarları. Düzenledikten sonra: sudo systemctl restart taksi-transfer
PORT=3000
DATA_DIR=/var/lib/taksi-transfer
APP_NAME=Taksi Transfer
# Yönetim paneli şifresi (en az 12 karakter, kimseyle paylaşmayın)
ADMIN_PASS=
# Veri sorumlusu (yasal metinlerde görünür)
CONTROLLER_NAME=
CONTROLLER_ADDR=
CONTROLLER_EMAIL=
SUPPORT_EMAIL=
# Barındırma (yasal metinlerde görünür)
HOST_NAME=
HOST_COUNTRY=Türkiye
# Üyelik ve kefil
INVITE_ONLY=1
VERIFY_REQUIRED=1
IDLE_MIN=120
# SMS (İleti Merkezi)
SMS_PROVIDER=iletimerkezi
SMS_KEY=
SMS_HASH=
SMS_SENDER=
SOS_PHONE=
# Haftalık şifreli yedek maili
BACKUP_PASS=
BACKUP_EMAIL=
# E-posta (isteğe bağlı)
MAIL_PROVIDER=
BREVO_KEY=
RESEND_KEY=
MAIL_FROM=
# Semt önerisi (isteğe bağlı)
GOOGLE_MAPS_KEY=
PLACES_DAILY_MAX=3000
EOF
fi
chown root:taksi /etc/taksi-transfer.env
chmod 640 /etc/taksi-transfer.env

echo "== 5/7 Otomatik başlatma (systemd)"
cat > /etc/systemd/system/taksi-transfer.service <<'EOF'
[Unit]
Description=Taksi Transfer
After=network-online.target
Wants=network-online.target

[Service]
User=taksi
Group=taksi
WorkingDirectory=/opt/taksi-transfer
EnvironmentFile=/etc/taksi-transfer.env
ExecStart=/usr/bin/node server.js
Restart=always
RestartSec=3
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true
ReadWritePaths=/var/lib/taksi-transfer

[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload
systemctl enable taksi-transfer

echo "== 6/7 HTTPS (Caddy)"
if ! command -v caddy >/dev/null; then
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' > /etc/apt/sources.list.d/caddy-stable.list
  apt-get update -y && apt-get install -y caddy
fi
cat > /etc/caddy/Caddyfile <<EOF
$ALAN, www.$ALAN {
  encode gzip
  reverse_proxy 127.0.0.1:3000
}
EOF
systemctl reload caddy || systemctl restart caddy

echo "== 7/7 Güvenlik duvarı"
ufw allow OpenSSH >/dev/null
ufw allow 80/tcp >/dev/null
ufw allow 443/tcp >/dev/null
ufw --force enable >/dev/null

echo
echo "Kurulum bitti."
echo "Şimdi ayarları girin:   sudo nano /etc/taksi-transfer.env"
echo "Sonra başlatın:         sudo systemctl restart taksi-transfer"
echo "Durumu görün:           sudo systemctl status taksi-transfer"
echo "Uygulama:               https://$ALAN   Yönetim: https://$ALAN/admin"
