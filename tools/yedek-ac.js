'use strict';
// Haftalık yedek mailindeki .ttb dosyasını açar.
// Kullanım: node tools/yedek-ac.js taksi-yedek-2026-12-18.ttb "BACKUP_PASS şifresi"
// Çıktı: aynı klasöre .json olarak yazılır. Geri yüklemek için bu dosyayı DATA_DIR/db.json yapın (sunucu kapalıyken).
const fs = require('fs'), crypto = require('crypto'), zlib = require('zlib');
const [f, pass] = process.argv.slice(2);
if (!f || !pass) { console.log('Kullanım: node tools/yedek-ac.js dosya.ttb "şifre"'); process.exit(1); }
const b = fs.readFileSync(f);
if (b.slice(0, 4).toString() !== 'TTB1') { console.log('Bu bir Taksi Transfer yedeği değil.'); process.exit(1); }
const salt = b.slice(4, 20), iv = b.slice(20, 32), tag = b.slice(32, 48), enc = b.slice(48);
try {
  const d = crypto.createDecipheriv('aes-256-gcm', crypto.scryptSync(pass, salt, 32), iv); d.setAuthTag(tag);
  const out = zlib.gunzipSync(Buffer.concat([d.update(enc), d.final()]));
  const o = f.replace(/\.ttb$/, '') + '.json'; fs.writeFileSync(o, out); console.log('Açıldı: ' + o);
} catch (e) { console.log('Şifre yanlış veya dosya bozuk.'); process.exit(1); }
