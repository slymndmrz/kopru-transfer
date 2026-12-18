#!/usr/bin/env bash
# Taksi Transfer - yeni sürümü kurar. Veri ve ayarlar korunur.
# Kullanım (sunucuda, kod klasöründe): git pull && sudo bash deploy/guncelle.sh
set -euo pipefail
if [ "$(id -u)" -ne 0 ]; then echo "Bu betiği sudo ile çalıştırın."; exit 1; fi
KAYNAK="$(cd "$(dirname "$0")/.." && pwd)"
node --check "$KAYNAK/server.js"
rsync -a --delete --exclude .git --exclude node_modules --exclude data "$KAYNAK"/ /opt/taksi-transfer/ 2>/dev/null || { rm -rf /opt/taksi-transfer/*; cp -r "$KAYNAK"/. /opt/taksi-transfer/; rm -rf /opt/taksi-transfer/.git; }
systemctl restart taksi-transfer
sleep 2
systemctl --no-pager --lines=5 status taksi-transfer
echo "Güncellendi."
