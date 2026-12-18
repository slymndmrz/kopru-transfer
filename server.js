'use strict';
// Köprü Transfer - pilot sunucusu. Sıfır bağımlılık: yalnızca Node 18+ gerekir.
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto'), zlib = require('zlib');
const PORT = +process.env.PORT || 3000;
const DATA = process.env.DATA_DIR || path.join(__dirname, 'data');
const PUB = path.join(__dirname, 'public');
let ADMIN = process.env.ADMIN_PASS;
if (!ADMIN) { ADMIN = crypto.randomBytes(5).toString('hex'); console.log('ADMIN_PASS tanımlı değil. Geçici yönetici şifresi:', ADMIN); }
fs.mkdirSync(path.join(DATA, 'uploads'), { recursive: true });
const DBF = path.join(DATA, 'db.json');
const DEF = { radiusKm: 2, wideKm: 5, callSec: 10, tAcilis: 0, tKm: 39, tDk: 0, tBekle: 30, tTol: 15, tGece: 0, geceBas: 0, geceBit: 6, tTarih: 0, katipFee: 100, locFreshSec: 180, sosPhone: process.env.SOS_PHONE || '5428489271' };
let db = { users: {}, sessions: {}, transfers: {}, reports: [], support: {}, sos: [], tlog: [], ilan: [], rooms: {}, roomMem: {}, roomrep: [], settings: Object.assign({}, DEF) };
try { const j = JSON.parse(fs.readFileSync(DBF, 'utf8')); db = Object.assign(db, j); db.support = db.support || {}; db.settings = Object.assign({}, DEF, j.settings || {}); db.tlog = db.tlog || []; db.sos = db.sos || []; db.ilan = db.ilan || []; db.rooms = db.rooms || {}; db.roomrep = db.roomrep || []; if (j.settings && j.settings.tariffLo && j.settings.tKm === undefined) db.settings.tKm = Math.round((j.settings.tariffLo + j.settings.tariffHi) / 2); delete db.settings.tariffLo; delete db.settings.tariffHi; } catch (e) { }
let saveT = null;
function save() { if (saveT) return; saveT = setTimeout(() => { saveT = null; const tmp = DBF + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(db)); fs.renameSync(tmp, DBF); }, 300); }
const now = () => Date.now();
// ---------- yasal metinler ----------
// ---------- marka (her kurulum kendi adı ve rengiyle çalışır) ----------
const PANO = process.env.APP_MODE === 'pano'; // devir panosu: eşleştirme, çağrı dağıtımı, tutar ve belge yok
const BRAND = { name: process.env.APP_NAME || (PANO ? 'Taksi Transfer' : 'Köprü Transfer'), short: process.env.APP_SHORT || (process.env.APP_NAME || (PANO ? 'Taksi' : 'Köprü')).split(' ')[0], pri: /^#[0-9a-fA-F]{6}$/.test(process.env.BRAND_PRI || '') ? process.env.BRAND_PRI : '', acc: /^#[0-9a-fA-F]{6}$/.test(process.env.BRAND_ACC || '') ? process.env.BRAND_ACC : '', slogan: process.env.APP_SLOGAN || '' };
const BRAND_DIR = path.join(DATA, 'brand');
const brandSub = t => t.replace(/Köprü Transfer/g, BRAND.name);
const LEGAL_V = '2026-12-18.2';
const LEGAL_VARS = { ADI: BRAND.name, SURUM: LEGAL_V, SORUMLU: process.env.CONTROLLER_NAME || '[VERİ SORUMLUSU ADI SOYADI]', ADRES: process.env.CONTROLLER_ADDR || '[ADRES]', EPOSTA: process.env.CONTROLLER_EMAIL || '[E-POSTA]', TEL: process.env.SUPPORT_PHONE || '', DESTEK: process.env.SUPPORT_EMAIL || process.env.CONTROLLER_EMAIL || '[DESTEK E-POSTASI]', BARINDIRMA: process.env.HOST_NAME || '[BARINDIRMA SAĞLAYICISI]', BARINDIRMA_ULKE: process.env.HOST_COUNTRY || '[ÜLKE]' };
const LEGAL = { aydinlatma: 'Aydınlatma Metni', 'acik-riza': 'Açık Rıza Metni', kullanim: 'Kullanım Koşulları', gizlilik: 'Gizlilik Politikası', 'hesap-silme': 'Hesap ve Veri Silme', kunye: 'Künye' };
const escH = x => String(x).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function inline(t) { return escH(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\[([^\]]+)\]\((\/[a-z-]+)\)/g, '<a href="$2">$1</a>'); }
function mdHtml(md) {
  const out = []; let list = false;
  for (const raw of md.replace(/\{\{(\w+)\}\}/g, (m, k) => LEGAL_VARS[k] || m).split('\n')) {
    const l = raw.trimEnd();
    if (/^- /.test(l)) { if (!list) { out.push('<ul>'); list = true; } out.push('<li>' + inline(l.slice(2)) + '</li>'); continue; }
    if (list) { out.push('</ul>'); list = false; }
    if (/^# /.test(l)) out.push('<h1>' + inline(l.slice(2)) + '</h1>');
    else if (/^## /.test(l)) out.push('<h2>' + inline(l.slice(3)) + '</h2>');
    else if (/^\d+\. /.test(l)) out.push('<p>' + inline(l) + '</p>');
    else if (l) out.push('<p>' + inline(l) + '</p>');
  }
  if (list) out.push('</ul>'); return brandSub(out.join('\n'));
}
const pwOk = x => { x = String(x || ''); return x.length >= 8 && x.length <= 64 && /\p{Ll}/u.test(x) && /\p{Lu}/u.test(x) && /\d/.test(x) && /[^\p{L}\p{N}\s]/u.test(x); };
const PW_MSG = 'Şifre en az 8 karakter olmalı; küçük harf, büyük harf, rakam ve noktalama işareti (. , ! ? - _ vb.) içermeli.';
function legalHtml(name) { let f = path.join(__dirname, 'legal', name + '.md'); const pf = path.join(__dirname, 'legal', 'pano', name + '.md'); if (PANO && fs.existsSync(pf)) f = pf; return fs.existsSync(f) ? mdHtml(fs.readFileSync(f, 'utf8')) : null; }
function legalPage(name) {
  const body = legalHtml(name); if (!body) return null;
  return '<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + escH(LEGAL[name]) + ' · ' + escH(BRAND.name) + '</title><style>body{font:16px/1.55 system-ui,sans-serif;margin:0;background:#f4f6f8;color:#101828}main{max-width:720px;margin:0 auto;padding:20px;background:#fff;min-height:100vh}h1{font-size:24px}h2{font-size:18px;margin-top:24px}a{color:#173653}</style></head><body><main>' + body + '<p><a href="/">Uygulamaya dön</a></p></main></body></html>';
}
// ---------- SMS doğrulama (OTP) ----------
const SMS = process.env.SMS_PROVIDER || 'log';
const otps = new Map(), pendReg = new Map(), lastCode = new Map();
const hashCode = (ph, c) => crypto.createHash('sha256').update(ph + ':' + c + ':' + (process.env.OTP_SALT || 'kt')).digest('hex');
async function smsSend(phone, text) {
  if (SMS === 'iletimerkezi') {
    const r = await fetch('https://api.iletimerkezi.com/v1/send-sms/json', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ request: { authentication: { key: process.env.SMS_KEY, hash: process.env.SMS_HASH }, order: { sender: process.env.SMS_SENDER || 'APITEST', iys: '0', message: { text, receipents: { number: ['90' + phone] } } } } }) });
    const j = await r.json().catch(() => ({})); return !!(j.response && j.response.status && j.response.status.code === 200);
  }
  console.log('[SMS-LOG] 0' + phone + ': ' + text); return true;
}
// e-posta (isteğe bağlı): MAIL_PROVIDER=brevo (BREVO_KEY) veya resend (RESEND_KEY); MAIL_FROM gönderen adres. Yoksa yalnızca günlüğe yazılır.
async function mailSend(to, subject, text, att) {
  const mp = process.env.MAIL_PROVIDER, from = process.env.MAIL_FROM || '';
  try {
    if (mp === 'brevo') { const r = await fetch('https://api.brevo.com/v3/smtp/email', { method: 'POST', headers: { 'content-type': 'application/json', 'api-key': process.env.BREVO_KEY || '' }, body: JSON.stringify(Object.assign({ sender: { email: from, name: process.env.APP_NAME || 'Taksi Transfer' }, to: [{ email: to }], subject, textContent: text }, att ? { attachment: [{ name: att.name, content: att.b64 }] } : {})) }); return r.ok; }
    if (mp === 'resend') { const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (process.env.RESEND_KEY || '') }, body: JSON.stringify(Object.assign({ from, to: [to], subject, text }, att ? { attachments: [{ filename: att.name, content: att.b64 }] } : {})) }); return r.ok; }
  } catch (e) { return false; }
  console.log('[MAIL-LOG] ' + to + ': ' + subject + ' / ' + text + (att ? ' [ek: ' + att.name + ', ' + att.b64.length + ' karakter]' : '')); return true;
}
const pwr = new Map(); // şifre sıfırlama kodları, yalnızca bellekte
async function otpSend(phone, ipa) {
  const o = otps.get(phone) || { sends: [] }, t = Date.now();
  o.sends = o.sends.filter(x => t - x < 3600000);
  if (o.sends.length && t - o.sends[o.sends.length - 1] < (process.env.OTP_GAP_MS ? +process.env.OTP_GAP_MS : 60000)) return { error: 'Yeni kod için 1 dakika bekleyin.' };
  if (o.sends.length >= 5) return { error: 'Çok fazla kod istendi. 1 saat sonra tekrar deneyin.' };
  if (limited('os' + ipa, 12, 3600000)) return { error: 'Bu bağlantıdan çok fazla kod istendi. Daha sonra deneyin.' };
  const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  const ok = await smsSend(phone, BRAND.name + ' giriş kodunuz: ' + code + ' (5 dk geçerli). Kimseyle paylaşmayın.');
  if (!ok) return { error: 'SMS gönderilemedi. Biraz sonra tekrar deneyin veya destek hattını arayın.' };
  o.sends.push(t); o.h = hashCode(phone, code); o.exp = t + 300000; o.tries = 0; otps.set(phone, o);
  if (SMS === 'log') lastCode.set(phone, code);
  return { ok: 1 };
}
function otpCheck(phone, code) {
  const o = otps.get(phone); if (!o || !o.h || Date.now() > o.exp) return 'Kodun süresi doldu. Yeni kod isteyin.';
  if (++o.tries > 5) { o.h = null; return 'Çok fazla yanlış deneme. Yeni kod isteyin.'; }
  if (!safeEq(hashCode(phone, String(code || '').replace(/\D/g, '')), o.h)) return 'Kod yanlış.';
  o.h = null; return null;
}
setInterval(() => { const t = Date.now(); for (const [k, v] of otps) if (!v.h && (!v.sends.length || t - v.sends[v.sends.length - 1] > 3600000)) otps.delete(k); for (const [k, v] of pendReg) if (t - v.ts > 900000) pendReg.delete(k); }, 600000).unref();
if (SMS === 'log') console.log('UYARI: SMS_PROVIDER ayarlı değil. Kodlar yalnızca bu günlüğe yazılır, gerçek SMS gitmez.');
function finishLogin(req, res, u) {
  for (const k in db.sessions) if (db.sessions[k].uid === u.id) delete db.sessions[k];
  const old = clients.get(u.id); if (old) { for (const r of old) { try { r.write('event: info\ndata: ' + JSON.stringify({ text: 'Hesabınıza başka bir cihazdan giriş yapıldı.' }) + '\n\n'); r.end(); } catch (e) { } } clients.delete(u.id); }
  return J(res, 200, meOut(u), { 'set-cookie': login(req, res, u) });
}
const needConsent = u => !(u.legal && u.legal.v === LEGAL_V);
const rid = n => crypto.randomBytes(n || 8).toString('hex');
const ST = () => db.settings;
// Tarife: beklenen tutar = açılış + km×km ücreti + (süre×dakika ücreti×bekleme oranı), gece saatlerinde zamlı; ±tolerans
function fareRange(km, dk, ts) {
  const s = ST(), h = +new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Europe/Istanbul' }).format(new Date(ts || now()));
  const night = s.geceBas <= s.geceBit ? (h >= s.geceBas && h < s.geceBit) : (h >= s.geceBas || h < s.geceBit);
  let e = s.tAcilis + km * s.tKm + dk * s.tDk * s.tBekle / 100; if (night) e *= 1 + s.tGece / 100;
  const r10 = x => Math.max(0, Math.round(x / 10) * 10), tol = s.tTol / 100;
  return { lo: r10(e * (1 - tol)), hi: r10(e * (1 + tol)), night };
}

// ---------- yardımcılar ----------
function safeEq(a, b) { const A = Buffer.from(String(a)), B = Buffer.from(String(b)); return A.length === B.length && crypto.timingSafeEqual(A, B); }
function normPhone(p) { let d = String(p || '').replace(/\D/g, ''); if (d.startsWith('90') && d.length === 12) d = d.slice(2); if (d.startsWith('0')) d = d.slice(1); return /^5\d{9}$/.test(d) ? d : null; }
function plateN(v) { const t = String(v || '').toUpperCase().replace(/[^0-9A-Z]/g, ''); const m = t.match(/^(\d{2})([A-Z]{1,3})(\d{2,4})$/); if (!m) return null; const il = +m[1]; if (il < 1 || il > 81) return null; return m[1] + ' ' + m[2] + ' ' + m[3]; }
function hav(a, b, c, d) { const R = 6371, r = Math.PI / 180, dl = (c - a) * r, dn = (d - b) * r; const x = Math.sin(dl / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(dn / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); }
const clean = (s, n) => String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
const rates = {};
function limited(key, max, ms) { const r = rates[key] = rates[key] && rates[key].t > now() ? rates[key] : { n: 0, t: now() + ms }; r.n++; return r.n > max; }
setInterval(() => { for (const k in rates) if (rates[k].t < now()) delete rates[k]; for (const k in db.sessions) if (db.sessions[k].exp < now()) delete db.sessions[k]; }, 600000).unref();
function ip(req) { const x = String(req.headers['x-forwarded-for'] || '').split(',').map(v => v.trim()).filter(Boolean); return x.length ? x[x.length - 1] : String(req.socket.remoteAddress || ''); }

function pubUser(u) {
  const n = (u.nA || 0) + (u.nB || 0);
  return { id: u.id, role: u.role, name: u.name, plaka: u.plaka, durak: u.durak, status: u.status, avail: !!u.avail, lic: !!u.lic, card: !!u.card, rating: u.rn ? +(u.rs / u.rn).toFixed(1) : null, ratingN: u.rn || 0, count: n, badge: n >= 20 ? 'Altın' : n >= 10 ? 'Gümüş' : 'Bronz', hist: (u.hist || []).slice(0, 10), supUnread: ((db.support[u.id] || {}).u) || 0, needConsent: needConsent(u), mk: !!(u.legal && u.legal.mk) };
}
function card(u, showPhone) { return { name: u.name, plaka: u.plaka, durak: u.durak, role: u.role, rating: u.rn ? +(u.rs / u.rn).toFixed(1) : null, phone: showPhone ? u.phone : null }; }

// ---------- SSE ----------
const clients = new Map(), timers = {};
function send(uid, ev, data) { const set = clients.get(uid); if (!set) return; const m = 'event: ' + ev + '\ndata: ' + JSON.stringify(data === undefined ? null : data) + '\n\n'; for (const r of set) { try { r.write(m); } catch (e) { } } }

// ---------- transfer mantığı ----------
function view(t, uid) {
  const role = t.a === uid ? 'A' : 'B';
  const other = db.users[role === 'A' ? t.b : t.a];
  const live = !['done', 'cancelled'].includes(t.status) || (t.doneAt && now() - t.doneAt < 3600000);
  const me = db.users[uid];
  const pos = other && other.lat != null && now() - (other.locAt || 0) < 120000 ? { lat: other.lat, lng: other.lng } : null;
  const aPos = db.users[t.a] && db.users[t.a].lat != null ? { lat: db.users[t.a].lat, lng: db.users[t.a].lng } : { lat: t.aLat, lng: t.aLng };
  let eta = null;
  if (t.status === 'matched' && t.b && pos) { const ap = aPos, bp = role === 'A' ? pos : (me.lat != null ? { lat: me.lat, lng: me.lng } : null); if (bp) eta = Math.max(1, Math.round(hav(ap.lat, ap.lng, bp.lat, bp.lng) / 0.4)); }
  return {
    id: t.id, role, status: t.status, semt: t.semt, dir: t.dir, adres: t.adres || '', km: t.km || 0, dk: t.dk || 0, tutar: t.tutar || 0, flag: !!t.flag,
    lo: t.lo || 0, hi: t.hi || 0, fee: t.fee || 0, nCalls: (t.calls || []).length, ttl: t.status === 'searching' ? Math.max(0, (t.callEnd || 0) - now()) : 0,
    other: other ? card(other, live) : null, otherPos: pos, aPos: aPos, eta, rated: role === 'A' ? !!t.rA : !!t.rB, katip: db.users[t.a] && db.users[t.a].role === 'K'
  };
}
function push(t) { [t.a, t.b].forEach(id => { const u = db.users[id]; if (u && u.active === t.id) send(id, 'tr', view(t, id)); }); }
function endCalls(t, taken) { (t.calls || []).forEach(id => send(id, 'callEnd', { id: t.id, taken: !!taken })); }
function eligible(t, radius, excl) {
  const A = db.users[t.a], ax = A.lat != null ? A.lat : t.aLat, ay = A.lat != null ? A.lng : t.aLng, out = [];
  for (const id in db.users) {
    const u = db.users[id];
    if (u.role !== 'T' || u.status !== 'approved' || !u.avail || u.active || id === t.a || excl.has(id)) continue;
    if (u.lat == null || now() - (u.locAt || 0) > ST().locFreshSec * 1000) continue;
    if (!(clients.get(id) && clients.get(id).size)) continue;
    const d = hav(ax, ay, u.lat, u.lng); if (d <= radius) out.push({ id, d });
  }
  return out;
}
function startCalls(t, radius) {
  clearTimeout(timers[t.id]);
  const excl = new Set(t.excl || []), list = eligible(t, radius, excl);
  t.round = (t.round || 0) + 1; const round = t.round;
  t.status = 'searching'; t.calls = list.map(x => x.id); t.callEnd = now() + ST().callSec * 1000;
  const A = db.users[t.a];
  list.forEach(x => send(x.id, 'call', { id: t.id, semt: t.semt, dir: t.dir, dist: +x.d.toFixed(1), eta: Math.max(1, Math.round(x.d / 0.4)), ttl: ST().callSec * 1000, a: card(A, false) }));
  if (!list.length) { t.status = 'nomatch'; push(t); save(); return; }
  timers[t.id] = setTimeout(() => { if (t.status === 'searching' && t.round === round) { endCalls(t); t.status = 'nomatch'; push(t); save(); } }, ST().callSec * 1000 + 500);
  push(t); save();
}
function release(uid, t) { const u = db.users[uid]; if (u && u.active === t.id) { u.active = null; if (u.avBefore !== undefined) { u.avail = u.avBefore; u.avBefore = undefined; } send(uid, 'tr', null); send(uid, 'me', pubUser(u)); } }
function addHist(u, o) { u.hist = u.hist || []; u.hist.unshift(Object.assign({ ts: now() }, o)); u.hist.length = Math.min(u.hist.length, 20); }

// ---------- HTTP ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff': 'font/woff', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };
const CSP = "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; media-src 'self' blob: data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'";
function J(res, code, obj, extra) { res.writeHead(code, Object.assign({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }, extra || {})); res.end(JSON.stringify(obj)); }
function body(req, max) { return new Promise((ok, no) => { const c = []; let n = 0; req.on('data', d => { n += d.length; if (n > max) { no(new Error('big')); req.destroy(); } else c.push(d); }); req.on('end', () => ok(Buffer.concat(c))); req.on('error', no); }); }
function cookies(req) { const o = {}; String(req.headers.cookie || '').split(';').forEach(p => { const i = p.indexOf('='); if (i > 0) o[p.slice(0, i).trim()] = p.slice(i + 1).trim(); }); return o; }
function authUser(req) { const s = db.sessions[cookies(req).sid]; if (!s || s.exp < now()) return null; return db.users[s.uid] || null; }
function login(req, res, u) { const tok = rid(24); db.sessions[tok] = { uid: u.id, exp: now() + 365 * 864e5 }; save(); const sec = (req.headers['x-forwarded-proto'] === 'https') ? '; Secure' : ''; return 'sid=' + tok + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' + 365 * 86400 + sec; }
function meOut(u) { const o = { me: pubUser(u) }; if (u.active && db.transfers[u.active]) o.tr = view(db.transfers[u.active], u.id); else o.tr = null; return o; }
const adminFails = new Map();
const isAdmin = req => safeEq(req.headers['x-admin'] || '', ADMIN);

// ---------- Hareketsizlikte çevrimdışı ----------
// 2 saat boyunca uygulamada hiçbir işlem yapmayan çevrimiçi kullanıcı çevrimdışı olur; isterse tek dokunuşla tekrar çevrimiçi olur.
const IDLE_MS = (+process.env.IDLE_MIN || 120) * 60000;
setInterval(() => { const t = now(); let ch = false; for (const u of Object.values(db.users)) { if (!u.avail) continue; const last = u.lastAct || u.created || 0; if (t - last > IDLE_MS) { u.avail = false; delete upos[u.id]; ch = true; send(u.id, 'pano', { kind: 'autooff' }); } } if (ch) save(); }, 60000).unref();
// ---------- Davet ----------
const INVITE_ONLY = process.env.INVITE_ONLY !== '0';
const INV_CH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function invNew(by, days) { db.invites = db.invites || {}; let c; do { c = Array.from(crypto.randomBytes(6)).map(x => INV_CH[x % INV_CH.length]).join(''); } while (db.invites[c]); db.invites[c] = { by, at: now(), exp: now() + days * 864e5, used: null }; return c; }
function invPrune() { const t = now() - 30 * 864e5; for (const c in (db.invites || {})) { const v = db.invites[c]; if ((v.used && v.usedAt < t) || (!v.used && v.exp < t)) delete db.invites[c]; } }
// ---------- Devir sebebi ----------
// Taksiciler (plakası olan) ilan verirken sebep seçer. Katipler (plakasız) seçmez.
// Sebep yalnızca kayıtta ve yönetici panelinde durur; ilanı alan taksici görmez. Sağlık ayrıntısı istenmez (KVKK özel nitelikli veri).
const SEBEP = { mola: 'Mola / yemek', acil: 'Acil ihtiyaç', yorgun: 'Yorgunluk', ariza: 'Araç arızası' };
// ---------- Durak sırası ----------
// Sıra sunucuda tutulur, sıra saati sunucunun saatidir. Sıra yalnızca durak alanının içinden alınır.
// Durağa yalnızca davetle (6 haneli, 10 dk geçerli, tek kullanımlık kod veya QR) girilir.
// Konum yalnızca bellekte tutulur (dpos). Ekranı kapalı telefon konum göndermeyebilir: konumu bilinmeyen şoför cezalandırılmaz,
// yalnızca durak dışında olduğu kesin görülen şoför, tolerans süresi aşılınca sıradan düşer. Hile için itiraz + 60 sn konum doğrulama var.
const dpos = {}, DK_MIN = 60000, DK_FRESH = 2 * 60000, VARD = ['Sabahçı', 'Akşamcı', 'Tam gün'];
const DK_LIST = { radius: [30, 40, 60, 80, 100, 150], tol: [1, 2, 3, 5, 10], thr: [1, 2, 3, 4, 5] };
function dkDb() { db.duraks = db.duraks || {}; db.dmem = db.dmem || {}; return db.duraks; }
function dkOf(uid) { dkDb(); const m = db.dmem[uid]; return m && db.duraks[m.sid] ? db.duraks[m.sid] : null; }
function dkVar(v) { return VARD.includes(v) ? v : 'Tam gün'; }
function dkLog(st, t) { st.log.unshift({ ts: now(), t }); st.log = st.log.slice(0, 30); }
function dkMembers(st) { return Object.keys(db.dmem).filter(k => db.dmem[k].sid === st.id && db.users[k]); }
function dkName(uid) { const u = db.users[uid]; return u ? u.name : 'Silinen kullanıcı'; }
function dkPl(uid) { const u = db.users[uid]; return u ? (u.plaka || u.name) : 'Silinen'; }
function dkPosOf(uid, b) { const la = b && +b.lat, ln = b && +b.lng; if (b && !(+b.acc > 150) && isFinite(la) && isFinite(ln) && (la || ln) && Math.abs(la) <= 90 && Math.abs(ln) <= 180) { dpos[uid] = { lat: la, lng: ln, ts: now() }; } const p = dpos[uid]; return p && now() - p.ts < DK_FRESH ? p : null; }
// true: içeride, false: kesin dışarıda, null: bilinmiyor
function dkIn(st, uid, b) { const p = dkPosOf(uid, b); if (!p) return null; return hav(st.lat, st.lng, p.lat, p.lng) * 1000 <= st.radius; }
function dkPush(st, prevHead) { for (const k of dkMembers(st)) send(k, 'durak', {}); const h = st.q[0] && st.q[0].uid; if (h && h !== prevHead) send(h, 'info', { text: 'KAFADASIN! 1. sıradasın.', snd: 'sira' }); }
function dkRemove(st, uid, why) { const prev = st.q[0] && st.q[0].uid, i = st.q.findIndex(e => e.uid === uid); if (i < 0) return; st.q.splice(i, 1); if (why) dkLog(st, dkPl(uid) + ' ' + why); st.q.forEach(e => { e.obj = e.obj.filter(x => x !== uid); }); dkPush(st, prev); }
function dkQuit(uid, why) { const st = dkOf(uid); if (!st) return; dkRemove(st, uid, null); delete db.dmem[uid]; delete dpos[uid]; dkLog(st, dkName(uid) + ' ' + (why || 'duraktan ayrıldı'));
  if (st.founder === uid) { const nx = dkMembers(st)[0]; if (nx) { st.founder = nx; db.dmem[nx].role = 'kurucu'; dkLog(st, dkName(nx) + ' yeni kurucu'); } }
  if (!dkMembers(st).length) delete db.duraks[st.id]; else dkPush(st); }
function dkVerifyStart(st, e) { e.ver = now() + 60000; dkLog(st, dkPl(e.uid) + ' için konum doğrulaması istendi'); send(e.uid, 'info', { text: e.obj.length + ' şoför durakta olmadığını bildirdi. 60 sn içinde konumunu doğrula.', snd: 'sira' }); }
function dkPosChanged(uid) { const st = dkOf(uid); if (!st) return; const e = st.q.find(x => x.uid === uid); if (!e) return; const ins = dkIn(st, uid);
  if (ins === false) { if (!e.out) { e.out = now(); dkPush(st); } } else if (ins === true && e.out) { e.out = 0; dkPush(st); } }
function dkView(uid) {
  const st = dkOf(uid); if (!st) return { member: false };
  const m = db.dmem[uid], t = now(); let mine = null;
  const q = st.q.map(e => { const u = db.users[e.uid] || {}; const x = { uid: e.uid, name: u.name || 'Silinen', plaka: u.plaka || '', vardiya: (db.dmem[e.uid] || {}).v || '', ts: e.ts, out: !!e.out, obj: e.obj.length, iObj: e.obj.includes(uid), me: e.uid === uid, ver: !!e.ver }; if (x.me) mine = e; return x; });
  const inv = st.inv.filter(i => i.by === uid && !i.used && i.exp > t).pop();
  return { member: true, inside: dkIn(st, uid), stand: { name: st.name, radius: st.radius, tol: st.tol, thr: st.thr, founder: dkName(st.founder), mine: st.founder === uid }, me: { role: m.role, vardiya: m.v },
    q, dep: st.dep.filter(d => t - d < 3600000), log: st.log.slice(0, 8), invite: inv ? { code: inv.code, left: inv.exp - t } : null,
    members: dkMembers(st).map(k => ({ name: dkName(k), plaka: (db.users[k] || {}).plaka || '', vardiya: db.dmem[k].v, role: db.dmem[k].role })),
    verify: mine && mine.ver ? { left: mine.ver - t, n: mine.obj.length } : null };
}
async function durakApi(req, res, p, M, U) {
  dkDb(); const R = () => J(res, 200, Object.assign({ durak: dkView(U.id) }, meOut(U)));
  if (M === 'GET' && p === '/api/durak') return R();
  if (M !== 'POST') return J(res, 404, { error: 'Bulunamadı.' });
  const b = JSON.parse((await body(req, 2000)).toString() || '{}');
  let st = dkOf(U.id); const t = now();
  if (p === '/api/durak/join') {
    if (st) return J(res, 409, { error: 'Zaten bir durağa kayıtlısın.' });
    if (limited('dj' + U.id, 10, 3600000)) return J(res, 429, { error: 'Çok fazla deneme. Bir saat sonra tekrar dene.' });
    const code = String(b.code || '').replace(/\D/g, ''); let hit = null, hs = null;
    for (const x of Object.values(db.duraks)) for (const i of x.inv) if (i.code === code && !i.used && i.exp > t) { hit = i; hs = x; }
    if (!hit) return J(res, 400, { error: 'Kod geçersiz ya da süresi dolmuş. Durağındaki şoförden yeni kod iste.' });
    hit.used = true; db.dmem[U.id] = { sid: hs.id, v: dkVar(b.vardiya), role: 'sofor', ts: t }; U.durak = hs.name;
    dkLog(hs, U.name + ' durağa katıldı (' + dkName(hit.by) + ' davet etti)'); save(); dkPush(hs); return R();
  }
  if (p === '/api/durak/found') {
    if (st) return J(res, 409, { error: 'Zaten bir durağa kayıtlısın. Önce ayrıl.' });
    const nm = clean(b.name, 30); if (nm.length < 3) return J(res, 400, { error: 'Durak adı en az 3 harf olmalı.' });
    if (limited('df' + U.id, 3, 86400000)) return J(res, 429, { error: 'Bugün çok fazla durak eklendi.' });
    const pos = dkPosOf(U.id, b); if (!pos) return J(res, 400, { error: 'Konumun alınamadı. Durağın yanında konum iznini açıp tekrar dene.' });
    const id = rid(5); db.duraks[id] = { id, name: nm, lat: pos.lat, lng: pos.lng, radius: [40, 60, 100].includes(+b.radius) ? +b.radius : 60, tol: 3, thr: 2, founder: U.id, q: [], inv: [], dep: [], log: [], ts: t };
    db.dmem[U.id] = { sid: id, v: dkVar(b.vardiya), role: 'kurucu', ts: t }; U.durak = nm; dkLog(db.duraks[id], U.name + ' durağı kurdu'); save(); return R();
  }
  if (!st) return J(res, 403, { error: 'Önce bir durağa katıl.' });
  const mine = st.q.find(e => e.uid === U.id), prev = st.q[0] && st.q[0].uid;
  if (p === '/api/durak/take') {
    if (!U.plaka) return J(res, 409, { error: 'Sıra yalnızca taksiciler içindir. Katipler sırayı izler ve davet gönderebilir.' });
    if (mine) return J(res, 409, { error: 'Zaten sıradasın.' });
    const ins = dkIn(st, U.id, b); if (ins !== true) return J(res, 409, { error: ins === null ? 'Konumun alınamadı. Konum iznini açıp tekrar dene.' : 'Sıra yalnızca durak alanının içinden alınır.' });
    st.q.push({ uid: U.id, ts: t, obj: [], ver: 0, out: 0 }); dkLog(st, dkPl(U.id) + ' sıra aldı'); save(); dkPush(st, prev); return R();
  }
  if (p === '/api/durak/leave') { if (!mine) return J(res, 409, { error: 'Sırada değilsin.' }); dkRemove(st, U.id, 'sıradan çıktı'); save(); return R(); }
  if (p === '/api/durak/pick') { if (!mine || st.q[0] !== mine) return J(res, 409, { error: 'Kafada değilsin.' }); st.dep.push(t); st.dep = st.dep.filter(d => t - d < 3600000); dkRemove(st, U.id, 'yolcu aldı'); save(); return R(); }
  if (p === '/api/durak/pass') {
    if (!mine || st.q[0] !== mine) return J(res, 409, { error: 'Kafada değilsin.' }); if (st.q.length < 2) return J(res, 409, { error: 'Arkanda taksi yok.' });
    st.q.splice(0, 2, st.q[1], mine); dkLog(st, dkPl(U.id) + ' sırasını arkadakine geçti'); save(); dkPush(st, prev); return R();
  }
  if (p === '/api/durak/object') {
    const e = st.q.find(x => x.uid === String(b.uid || '')); if (!e) return J(res, 404, { error: 'Bu taksi artık sırada değil.' });
    if (e.uid === U.id) return J(res, 400, { error: 'Kendine itiraz edemezsin.' });
    if (dkIn(st, U.id, b) !== true) return J(res, 409, { error: 'İtiraz için durakta olman gerekir.' });
    if (e.ver) return J(res, 409, { error: 'Bu şoför zaten konum doğruluyor.' });
    if (!e.obj.includes(U.id)) e.obj.push(U.id); dkLog(st, dkPl(U.id) + ', ' + dkPl(e.uid) + ' için itiraz etti');
    send(e.uid, 'info', { text: U.name + ' durakta olmadığını bildirdi.' });
    if (e.obj.length >= st.thr) dkVerifyStart(st, e); save(); dkPush(st); return R();
  }
  if (p === '/api/durak/verify') {
    if (!mine || !mine.ver) return J(res, 409, { error: 'Doğrulama gerekmiyor.' });
    const ins = dkIn(st, U.id, b); if (ins !== true) return J(res, 409, { error: ins === null ? 'Konumun alınamadı. Konum iznini açıp tekrar dene.' : 'Konumun durak alanının dışında görünüyor. Durağa dönüp tekrar dene.' });
    mine.ver = 0; mine.obj = []; mine.out = 0; dkLog(st, dkPl(U.id) + ' konumunu doğruladı'); save(); dkPush(st); return R();
  }
  if (p === '/api/durak/invite') {
    if (limited('di' + U.id, 20, 3600000)) return J(res, 429, { error: 'Çok fazla kod oluşturuldu.' });
    st.inv = st.inv.filter(i => !i.used && i.exp > t && i.by !== U.id);
    const active = new Set(); for (const x of Object.values(db.duraks)) for (const i of x.inv) if (!i.used && i.exp > t) active.add(i.code);
    let c; do { c = String(crypto.randomInt(100000, 1000000)); } while (active.has(c));
    st.inv.push({ code: c, by: U.id, at: t, exp: t + 10 * DK_MIN, used: false }); save(); return R();
  }
  if (p === '/api/durak/rules') {
    if (st.founder !== U.id) return J(res, 403, { error: 'Kuralları yalnızca kurucu değiştirir.' });
    if (b.center) { const ps = dkPosOf(U.id, b); if (!ps) return J(res, 400, { error: 'Konumun alınamadı. Durağın ortasında konum iznini açıp tekrar dene.' }); st.lat = ps.lat; st.lng = ps.lng; for (const e of st.q) e.out = 0; dkLog(st, 'Durak alanı ' + dkName(U.id) + ' tarafından yeniden konumlandı'); }
    else if (b.name) { const n2 = clean(b.name, 30); if (n2.length < 3) return J(res, 400, { error: 'Durak adı en az 3 harf olmalı.' }); st.name = n2; for (const k of dkMembers(st)) db.users[k].durak = n2; dkLog(st, 'Durağın adı “' + n2 + '” oldu'); }
    else { const L = DK_LIST[b.key]; if (!L) return J(res, 400, { error: 'Geçersiz kural.' }); const ix = Math.max(0, Math.min(L.length - 1, L.indexOf(st[b.key]) + (+b.dir > 0 ? 1 : -1))); st[b.key] = L[ix];
      dkLog(st, { radius: 'Durak alanı ' + st.radius + ' m', tol: 'Dışarıda bekleme ' + st.tol + ' dk', thr: 'İtiraz eşiği ' + st.thr + ' şoför' }[b.key] + ' oldu'); }
    save(); dkPush(st); return R();
  }
  if (p === '/api/durak/quit') { dkQuit(U.id); U.durak = ''; save(); return R(); }
  return J(res, 404, { error: 'Bulunamadı.' });
}
// Doğrulama süresi ve dışarıda kalma denetimi
setInterval(() => { const t = now(); let ch = false; for (const st of Object.values(dkDb())) for (const e of st.q.slice()) {
  if (e.ver && t > e.ver) { e.ver = 0; dkRemove(st, e.uid, 'konumunu doğrulamadı, sıradan düştü'); send(e.uid, 'info', { text: 'Konumunu doğrulamadığın için sıran düştü.' }); ch = true; continue; }
  if (e.out) { const ins = dkIn(st, e.uid); if (ins === true) { e.out = 0; dkPush(st); continue; } if (t - e.out > st.tol * DK_MIN) { dkRemove(st, e.uid, st.tol + ' dk durak dışında kaldı, sıradan düştü'); send(e.uid, 'info', { text: 'Durak dışında ' + st.tol + ' dk kaldığın için sıran düştü.' }); ch = true; } }
  for (const st2 of [st]) st2.inv = st2.inv.filter(i => !i.used && i.exp > t - 3600000);
} if (ch) save(); }, 5000).unref();
// ---------- Google Places (adres önerisi) ----------
// Anahtar yalnızca sunucuda durur. Yazılan metin (semt) Google'a gider, kullanıcı bilgisi gitmez.
const GKEY = process.env.GOOGLE_MAPS_KEY || '', PLACES_MAX = +process.env.PLACES_DAILY_MAX || 3000; let plDay = '', plN = 0;
function placesDay() { const d = new Date().toISOString().slice(0, 10); if (d !== plDay) { plDay = d; plN = 0; } return plN; }
async function gPlaces(method, pth, bodyObj, fields) {
  placesDay(); plN++;
  try {
    const ac = new AbortController(); const tm = setTimeout(() => ac.abort(), 4000);
    const r = await fetch('https://places.googleapis.com/v1/' + pth, { method, signal: ac.signal, headers: Object.assign({ 'X-Goog-Api-Key': GKEY }, fields ? { 'X-Goog-FieldMask': fields } : {}, bodyObj ? { 'content-type': 'application/json' } : {}), body: bodyObj ? JSON.stringify(bodyObj) : undefined });
    clearTimeout(tm); if (!r.ok) { console.error('places', r.status, (await r.text()).slice(0, 200)); return null; } return await r.json();
  } catch (e) { console.error('places', e.message); return null; }
}
// ---------- 5651 trafik kaydı (yer sağlayıcı) ----------
// Her API isteği: zaman, kaynak IP, kullanıcı, yöntem, adres, sonuç. İçerik yazılmaz. Günlük dosya, zincirleme SHA-256 ile değiştirilemezlik.
const TDIR = path.join(DATA, 'trafik'); try { fs.mkdirSync(TDIR, { recursive: true }); } catch (e) { }
const TDAYS = Math.min(730, Math.max(365, +process.env.TRAFFIC_DAYS || 365));
let tBuf = [], tDay = '', tPrev = '';
function tFile(d) { return path.join(TDIR, d + '.log'); }
function tLog(o) {
  const d = new Date().toISOString().slice(0, 10);
  if (d !== tDay) { tFlush(); tDay = d; tPrev = ''; try { const L = fs.readFileSync(tFile(d), 'utf8').trim().split('\n'); tPrev = JSON.parse(L[L.length - 1]).h || ''; } catch (e) { } }
  const line = JSON.stringify(o); const h = crypto.createHash('sha256').update(tPrev + line).digest('hex').slice(0, 32); tPrev = h;
  tBuf.push(JSON.stringify(Object.assign(o, { h })));
  if (tBuf.length > 200) tFlush();
}
function tFlush() { if (!tBuf.length || !tDay) return; try { fs.appendFileSync(tFile(tDay), tBuf.join('\n') + '\n'); } catch (e) { console.error('trafik kaydı yazılamadı', e.message); } tBuf = []; }
setInterval(tFlush, 3000).unref(); process.on('exit', tFlush);
setInterval(() => { const lim = new Date(now() - TDAYS * 864e5).toISOString().slice(0, 10); try { for (const f of fs.readdirSync(TDIR)) if (/^\d{4}-\d{2}-\d{2}\.log$/.test(f) && f.slice(0, 10) < lim) fs.unlinkSync(path.join(TDIR, f)); } catch (e) { } }, 6 * 3600000).unref();
const server = http.createServer(async (req, res) => {
  try {
    const u0 = new URL(req.url, 'http://x'), p = u0.pathname;
    if (p.startsWith('/api/') && !p.startsWith('/api/admin/')) { const t0 = new Date().toISOString(), au = authUser(req), sp = req.socket.remotePort; res.on('finish', () => tLog({ t: t0, ip: ip(req), port: sp, u: au ? au.id : '', m: req.method, p, s: res.statusCode })); }
    res.setHeader('x-content-type-options', 'nosniff'); res.setHeader('referrer-policy', 'no-referrer'); if (req.headers['x-forwarded-proto'] === 'https') res.setHeader('strict-transport-security', 'max-age=31536000'); res.setHeader('content-security-policy', CSP);
    if (p === '/healthz') { res.writeHead(200, { 'content-type': 'text/plain' }); return res.end('ok'); }
    if (p.startsWith('/api/')) return await api(req, res, p, u0);
    const lp = p.replace(/^\//, '');
    if (LEGAL[lp]) { const h = legalPage(lp); res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' }); return res.end(h); }
    // statik
    let f = p === '/' ? '/index.html' : p === '/admin' ? '/admin.html' : p;
    const bf = path.join(BRAND_DIR, path.basename(f));
    if (/^\/(logo\.svg|icon-(192|512|maskable)\.png)$/.test(f) && fs.existsSync(bf)) { res.writeHead(200, { 'content-type': MIME[path.extname(bf)] || 'application/octet-stream', 'cache-control': 'no-cache' }); return fs.createReadStream(bf).pipe(res); }
    const full = path.normalize(path.join(PUB, f));
    if (!full.startsWith(PUB + path.sep) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) { res.writeHead(404); return res.end('Bulunamadı'); }
    const ext = path.extname(full);
    if (['.html', '.webmanifest'].includes(ext)) {
      let t = brandSub(fs.readFileSync(full, 'utf8')).replace(/content="Köprü"/g, 'content="' + escH(BRAND.short) + '"').replace('"short_name":"Köprü"', '"short_name":' + JSON.stringify(BRAND.short));
      if (ext === '.html') { t = t.replace('<html ', '<html data-app="' + escH(BRAND.name) + '" '); if (BRAND.pri || BRAND.acc) t = t.replace('</head>', '<style>:root{' + (BRAND.pri ? '--pri:' + BRAND.pri + ';' : '') + (BRAND.acc ? '--acc:' + BRAND.acc + ';' : '') + '}</style></head>'); if (BRAND.pri) t = t.replace(/(name="theme-color" content=")[^"]*/, '$1' + BRAND.pri); }
      else if (BRAND.pri) t = t.replace(/("theme_color":")[^"]*/, '$1' + BRAND.pri);
      res.writeHead(200, { 'content-type': MIME[ext] + (ext === '.html' ? '; charset=utf-8' : ''), 'cache-control': 'no-cache' }); return res.end(t);
    }
    res.writeHead(200, { 'content-type': MIME[ext] || 'application/octet-stream', 'cache-control': ['.html', '.js', '.css', '.webmanifest'].includes(ext) ? 'no-cache' : 'public, max-age=86400' });
    fs.createReadStream(full).pipe(res);
  } catch (e) { if (e instanceof SyntaxError) { if (!res.headersSent) J(res, 400, { error: 'Geçersiz istek' }); else res.end(); } else { console.error(e); if (!res.headersSent) J(res, e.message === 'big' ? 413 : 500, { error: e.message === 'big' ? 'Dosya çok büyük' : 'Sunucu hatası' }); else res.end(); } }
});

async function api(req, res, p, url) {
  const M = req.method;
  // --- admin ---
  if (p.startsWith('/api/admin/')) {
    if (limited('adm' + ip(req), 300, 600000)) return J(res, 429, { error: 'Çok fazla istek' });
    const af = adminFails.get(ip(req)) || { n: 0, t: 0 }; if (now() - af.t > 600000) { af.n = 0; }
    if (af.n >= 8) return J(res, 429, { error: 'Çok fazla yanlış şifre. 10 dakika sonra tekrar deneyin.' });
    if (!isAdmin(req)) { af.n++; af.t = now(); adminFails.set(ip(req), af); return J(res, 401, { error: 'Yönetici şifresi yanlış' }); }
    adminFails.delete(ip(req));
    return admin(req, res, p, M);
  }
  { const lm = p.match(/^\/api\/legal\/([a-z-]+)$/); if (lm && M === 'GET') { const h = LEGAL[lm[1]] && legalHtml(lm[1]); return h ? J(res, 200, { title: LEGAL[lm[1]], html: h, v: LEGAL_V }) : J(res, 404, { error: 'Yok' }); } }
  if (p === '/api/config' && M === 'GET') return J(res, 200, { invite: PANO && INVITE_ONLY && Object.keys(db.users).length > 0, places: !!GKEY, name: BRAND.name, slogan: BRAND.slogan, pano: PANO, first: PANO && CLAIM_FIRST, msgs: MSGS, wa: String(process.env.ADMIN_WA || '').replace(/\D/g, ''), tel: process.env.SUPPORT_PHONE || '', mail: process.env.SUPPORT_EMAIL || process.env.CONTROLLER_EMAIL || '' });
  // --- SSE ---
  if (p === '/api/events' && M === 'GET') {
    const u = authUser(req); if (!u) return J(res, 401, { error: 'Giriş gerekli' });
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache, no-transform', connection: 'keep-alive', 'x-accel-buffering': 'no' });
    res.write('retry: 2500\n\n');
    if (!clients.has(u.id)) clients.set(u.id, new Set()); clients.get(u.id).add(res);
    const hb = setInterval(() => { try { res.write(': k\n\n'); } catch (e) { } }, 20000);
    req.on('close', () => { clearInterval(hb); const s = clients.get(u.id); if (s) { s.delete(res); if (!s.size) { clients.delete(u.id); } } });
    return;
  }
  // --- şifremi unuttum (SMS veya e-posta kodu) ---
  if (PANO && M === 'POST' && (p === '/api/pwreset' || p === '/api/pwreset/confirm')) {
    if (!/json/.test(req.headers['content-type'] || '')) return J(res, 415, { error: 'Geçersiz istek' });
    const b = JSON.parse((await body(req, 3000)).toString() || '{}');
    const phone = normPhone(b.phone); if (!phone) return J(res, 400, { error: 'Telefonu 05xx biçiminde, 10 hane olarak girin.' });
    const u = Object.values(db.users).find(x => x.phone === phone);
    if (p === '/api/pwreset') {
      if (limited('pw' + phone, 3, 3600000) || limited('pwi' + ip(req), 10, 3600000)) return J(res, 429, { error: 'Çok fazla deneme. Bir saat sonra tekrar deneyin.' });
      const via = b.via === 'email' ? 'email' : 'sms';
      if (u && u.status !== 'suspended' && (via === 'sms' || u.email)) {
        const code = String(crypto.randomInt(100000, 1000000));
        pwr.set(phone, { h: hashCode(phone, code), exp: now() + 10 * 60000, tries: 0 });
        if (via === 'sms') await smsSend(phone, 'Taksi Transfer şifre sıfırlama kodunuz: ' + code + ' (10 dk geçerli). Kimseyle paylaşmayın.');
        else await mailSend(u.email, 'Taksi Transfer şifre sıfırlama kodu', 'Şifre sıfırlama kodunuz: ' + code + '\nKod 10 dakika geçerlidir. Siz istemediyseniz bu e-postayı yok sayın, kimseyle paylaşmayın.');
      }
      return J(res, 200, { ok: 1, via }); // kayıtlı olup olmadığı belli edilmez
    }
    const r = pwr.get(phone);
    if (!r || r.exp < now()) return J(res, 400, { error: 'Kodun süresi doldu. Yeni kod isteyin.' });
    if (r.tries >= 5) { pwr.delete(phone); return J(res, 429, { error: 'Çok yanlış deneme. Yeni kod isteyin.' }); }
    if (!u) return J(res, 400, { error: 'Kod yanlış.' });
    if (!safeEq(hashCode(phone, String(b.code || '').trim()), r.h)) { r.tries++; return J(res, 400, { error: 'Kod yanlış.' }); }
    if (!pwOk(b.pin)) return J(res, 400, { error: PW_MSG });
    u.pin = hashCode(phone, b.pin); for (const k in db.sessions) if (db.sessions[k].uid === u.id) delete db.sessions[k]; pwr.delete(phone); save();
    return J(res, 200, { ok: 1 });
  }
  // --- giriş / kayıt ---
  if (M === 'POST' && (p === '/api/register' || p === '/api/login')) {
    if (!/json/.test(req.headers['content-type'] || '')) return J(res, 415, { error: 'Geçersiz istek' });
    const b = JSON.parse((await body(req, 20000)).toString() || '{}');
    const phone = normPhone(b.phone); if (!phone) return J(res, 400, { error: 'Telefonu 05xx biçiminde, 10 hane olarak girin.' });
    if (limited('lg' + ip(req) + phone, 8, 600000)) return J(res, 429, { error: 'Çok fazla deneme. 10 dakika sonra tekrar deneyin.' });
    const found = Object.values(db.users).find(x => x.phone === phone);
    if (p === '/api/register') {
      if (found) return J(res, 409, { error: 'Bu numara kayıtlı. Giriş yapın.' });
      const name = clean(b.name, 60), pl = plateN(b.plaka);
      if (name.split(/\s+/).length < 2 || name.length < 5) return J(res, 400, { error: 'Ad ve soyadınızı girin.' });
      if (!pl && !(PANO && !String(b.plaka || '').trim())) return J(res, 400, { error: 'Plakayı 34 T 1234 biçiminde girin. Katipseniz “Katibim”i seçin.' });
      if (PANO && !pl && !clean(b.durak, 40)) return J(res, 400, { error: 'Katipler için durak veya semt adı zorunludur (örn. Sultanahmet).' });
      if (!b.ack) return J(res, 400, { error: 'Aydınlatma Metni’ni okuduğunuzu işaretleyin.' });
      if (!b.terms) return J(res, 400, { error: 'Kullanım Koşulları ve Gizlilik Politikası’nı kabul etmeniz gerekir.' });
      if (PANO && !b.loc) return J(res, 400, { error: 'Konum bilginizin devir ilanlarını yakınlığa göre iletmek için işlenmesine açık rıza vermeniz gerekir.' });
      if (PANO) {
        if (!pwOk(b.pin)) return J(res, 400, { error: PW_MSG });
        const em = clean(b.email, 80); if (em && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) return J(res, 400, { error: 'E-posta geçersiz. İsteğe bağlı, boş bırakabilirsiniz.' });
        if (limited('rg' + ip(req), +process.env.SIGNUP_PER_DAY || 10, 86400000)) return J(res, 429, { error: 'Bugün çok fazla kayıt denendi. Yarın tekrar deneyin.' });
        // Davetle üyelik (Zello gibi): belge veya kimlik istenmez, bir üyenin davet kodu gerekir. İlk üye (kurucu) davetsiz girer.
        let inv = null; const anyUser = Object.keys(db.users).length > 0;
        if (INVITE_ONLY && anyUser) { const dc = String(b.davet || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); inv = (db.invites || {})[dc]; if (!inv || inv.used || inv.exp < now()) return J(res, 400, { error: dc ? 'Davet kodu geçersiz veya süresi dolmuş. Sizi davet edenden yeni kod isteyin.' : 'Taksi Transfer’e davetle üye olunur. Davet kodunuzu yazın.' }); }
        const nu = { id: rid(6), role: 'T', phone, name, plaka: pl || '', durak: clean(b.durak, 40), email: em, pin: hashCode(phone, b.pin), status: 'approved', avail: !PANO, rs: 0, rn: 0, nA: 0, nB: 0, hist: [], created: now(), legal: { v: LEGAL_V, ts: now(), mk: !!b.marketing, ip: ip(req) } };
        if (inv) { inv.used = nu.id; inv.usedAt = now(); nu.invitedBy = inv.by; } db.users[nu.id] = nu; save(); return finishLogin(req, res, nu);
      }
      const so = await otpSend(phone, ip(req)); if (so.error) return J(res, 429, { error: so.error });
      pendReg.set(phone, { ts: now(), name, pl, durak: clean(b.durak, 40), mk: !!b.marketing, ip: ip(req) });
      return J(res, 200, { otp: true, phone });
    }
    // login: taksici yalnızca telefonla, katip davet koduyla girer. Yeni giriş eski cihazın oturumunu kapatır.
    if (PANO && b.code) return J(res, 400, { error: 'Bu sürümde katip girişi yok.' });
    const mode = b.code ? 'K' : 'T';
    const u = found && found.role === mode ? found : null;
    if (!u) return J(res, 401, { error: mode === 'K' ? 'Telefon veya davet kodu yanlış.' : 'Bu numara kayıtlı değil. “Yeni kayıt” ile başvurun.' });
    if (mode === 'K' && !safeEq(String(b.code).trim().toUpperCase(), u.code)) return J(res, 401, { error: 'Telefon veya davet kodu yanlış.' });
    if (u.status === 'suspended') return J(res, 403, { error: 'Hesabınız askıya alındı. Yönetici ile görüşün.' });
    if (PANO) { if (!u.pin || !safeEq(hashCode(phone, String(b.pin || '')), u.pin)) return J(res, 401, { error: 'Telefon veya şifre yanlış.' }); return finishLogin(req, res, u); }
    if (mode === 'T') { const so = await otpSend(phone, ip(req)); if (so.error) return J(res, 429, { error: so.error }); return J(res, 200, { otp: true, phone }); }
    return finishLogin(req, res, u);
  }
  if (M === 'POST' && p === '/api/otp') {
    if (!/json/.test(req.headers['content-type'] || '')) return J(res, 415, { error: 'Geçersiz istek' });
    const b = JSON.parse((await body(req, 5000)).toString() || '{}'); const phone = normPhone(b.phone);
    if (!phone) return J(res, 400, { error: 'Telefon geçersiz.' });
    if (limited('ov' + ip(req) + phone, 12, 600000)) return J(res, 429, { error: 'Çok fazla deneme. 10 dakika sonra tekrar deneyin.' });
    if (b.resend) { if (!pendReg.has(phone) && !Object.values(db.users).some(x => x.phone === phone && x.role === 'T')) return J(res, 400, { error: 'Önce giriş veya kayıt yapın.' }); const so = await otpSend(phone, ip(req)); return so.error ? J(res, 429, { error: so.error }) : J(res, 200, { ok: 1 }); }
    const er = otpCheck(phone, b.code); if (er) return J(res, 401, { error: er });
    const pr = pendReg.get(phone); let u;
    if (pr) {
      if (Object.values(db.users).some(x => x.phone === phone)) { pendReg.delete(phone); return J(res, 409, { error: 'Bu numara kayıtlı. Giriş yapın.' }); }
      u = { id: rid(6), role: 'T', phone, name: pr.name, plaka: pr.pl, durak: pr.durak, status: 'pending', avail: true, rs: 0, rn: 0, nA: 0, nB: 0, hist: [], created: now(), legal: { v: LEGAL_V, ts: now(), mk: pr.mk, ip: pr.ip }, phoneOk: now() };
      db.users[u.id] = u; pendReg.delete(phone); save();
    } else { u = Object.values(db.users).find(x => x.phone === phone && x.role === 'T'); if (!u) return J(res, 401, { error: 'Bu numara kayıtlı değil.' }); if (u.status === 'suspended') return J(res, 403, { error: 'Hesabınız askıya alındı. Yönetici ile görüşün.' }); }
    return finishLogin(req, res, u);
  }
  const U = authUser(req);
  if (!U) return J(res, 401, { error: 'Giriş gerekli' });
  // Kullanıcı işlemi sayılanlar: konum ve canlı bağlantı dışındaki her POST (dokunuşta gelen /api/ping dahil).
  if (M === 'POST' && p !== '/api/pos') U.lastAct = now();
  if (M === 'GET' && p === '/api/me') return J(res, 200, meOut(U));
  if (M === 'POST' && p === '/api/logout') { delete db.sessions[cookies(req).sid]; save(); return J(res, 200, { ok: 1 }, { 'set-cookie': 'sid=; Path=/; Max-Age=0' }); }
  if (M === 'POST' && (p === '/api/consent' || p === '/api/marketing' || p === '/api/account/delete')) {
    const bb = JSON.parse((await body(req, 5000)).toString() || '{}');
    if (p === '/api/consent') { if (!bb.ack || !bb.terms) return J(res, 400, { error: 'Metinleri okuduğunuzu ve koşulları kabul ettiğinizi işaretleyin.' }); U.legal = { v: LEGAL_V, ts: now(), mk: !!bb.marketing, ip: ip(req) }; save(); return J(res, 200, meOut(U)); }
    if (p === '/api/marketing') { U.legal = Object.assign({ v: LEGAL_V, ts: now() }, U.legal || {}, { mk: !!bb.on, mkTs: now() }); save(); return J(res, 200, meOut(U)); }
    if (!bb.confirm) return J(res, 400, { error: 'Onay gerekli.' });
    if (U.active) return J(res, 409, { error: 'Aktif transferiniz var. Önce tamamlayın.' });
    for (const f of ['lic', 'card']) if (U[f]) { try { fs.unlinkSync(path.join(DATA, 'uploads', path.basename(U[f]))); } catch (e) { } }
    for (const k in db.sessions) if (db.sessions[k].uid === U.id) delete db.sessions[k];
    for (const t of Object.values(db.transfers)) if (t.a === U.id || t.b === U.id) { t.aLat = null; t.aLng = null; t.adres = ''; }
    for (const r of db.reports) if (r.uid === U.id) { r.name = 'Silinen kullanıcı'; r.phone = ''; }
    dkQuit(U.id, 'hesabını sildi'); delete upos[U.id]; for (const k in (db.roomMem || {})) db.roomMem[k] = db.roomMem[k].filter(x => x !== U.id);
    for (const k in db.rooms) db.rooms[k] = db.rooms[k].filter(x => x.uid !== U.id);
    for (const i of db.ilan) { if (i.uid === U.id) { i.status = 'closed'; i.lat = null; i.lng = null; } else if (i.ilgi) i.ilgi = i.ilgi.filter(x => x !== U.id); }
    delete db.support[U.id]; delete db.users[U.id]; save();
    const cl = clients.get(U.id); if (cl) { for (const r of cl) { try { r.end(); } catch (e) { } } clients.delete(U.id); }
    return J(res, 200, { ok: 1 }, { 'set-cookie': 'sid=; Path=/; Max-Age=0' });
  }
  if (needConsent(U) && !(p === '/api/logout' || p === '/api/events')) return J(res, 403, { error: 'Önce yasal metinleri onaylayın.', needConsent: true });
  if (M === 'POST' && p === '/api/sos') {
    if (limited('sos' + U.id, 4, 600000)) return J(res, 429, { error: 'Çok sık gönderildi. 112’yi arayın.' });
    const bb = JSON.parse((await body(req, 2000)).toString() || '{}'); const lat = +bb.lat, lng = +bb.lng, ok = isFinite(lat) && isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && (lat || lng);
    const t = U.active ? db.transfers[U.active] : null, ot = t ? db.users[t.a === U.id ? t.b : t.a] : null;
    const e = { id: rid(4), uid: U.id, name: U.name, phone: U.phone, plaka: U.plaka, lat: ok ? lat : (U.lat || null), lng: ok ? lng : (U.lng || null), other: ot ? { name: ot.name, phone: ot.phone, plaka: ot.plaka } : null, ts: now(), open: true };
    db.sos.unshift(e); db.sos.length = Math.min(db.sos.length, 100); save();
    smsSend(ST().sosPhone || '5428489271', 'ACIL (112 araniyor): ' + U.name + ' ' + (U.plaka || '') + ' 0' + U.phone + (e.lat ? ' konum ' + e.lat.toFixed(5) + ',' + e.lng.toFixed(5) : ' konum yok') + (ot ? ' eslesen ' + ot.name + ' 0' + ot.phone : '')).catch(() => { });
    return J(res, 200, { ok: 1 });
  }
  if (PANO && M === 'POST' && p === '/api/pos') {
    const pb = JSON.parse((await body(req, 1000)).toString() || '{}'), la = +pb.lat, ln = +pb.lng;
    if (!(isFinite(la) && isFinite(ln) && Math.abs(la) <= 90 && Math.abs(ln) <= 180 && (la || ln))) return J(res, 400, { error: 'Konum geçersiz.' });
    if (limited('ps' + U.id, 30, 60000)) return J(res, 429, { error: 'Çok sık.' });
    if (dkOf(U.id) && !(+pb.acc > 150)) { dpos[U.id] = { lat: la, lng: ln, ts: now() }; dkPosChanged(U.id); }
    if (!U.avail) { delete upos[U.id]; return J(res, 200, { ok: 1 }); }
    upos[U.id] = { lat: la, lng: ln, ts: now() }; return J(res, 200, { ok: 1 });
  }
  if (PANO && /^\/api\/(transfer|loc|lic|card)(\/|$)/.test(p)) return J(res, 404, { error: 'Bu sürümde yok.' });
  const vmm = M === 'GET' && p.match(/^\/api\/vm\/([a-f0-9]+)$/);
  if (vmm) {
    const v = db.vm && db.vm[vmm[1]]; let okv = false;
    if (v && v.k === 'r') okv = inRoom(v.ref, U.id);
    if (v && v.k === 'c') { const x = db.ilan.find(k => k.id === v.ref); okv = !!x && (x.uid === U.id || (x.ilgi || []).includes(U.id)); }
    if (!okv) return J(res, 404, { error: 'Ses bulunamadı.' });
    let f; try { f = fs.readFileSync(path.join(VDIR, vmm[1] + '.' + (VEXT[v.mime] || 'webm'))); } catch (e) { return J(res, 404, { error: 'Ses bulunamadı.' }); }
    res.writeHead(200, { 'content-type': v.mime, 'content-length': f.length, 'cache-control': 'private, max-age=86400' }); return res.end(f);
  }
  if (PANO && p === '/api/invite') {
    db.invites = db.invites || {}; const mine = () => Object.entries(db.invites).filter(([c, v]) => v.by === U.id && !v.used && v.exp > now()).map(([c, v]) => ({ code: c, exp: v.exp })), n = Object.values(db.users).filter(x => x.invitedBy === U.id).length;
    if (M === 'GET') return J(res, 200, { codes: mine(), invited: n });
    if (M === 'POST') { if (mine().length >= 5) return J(res, 409, { error: 'En fazla 5 açık davet kodunuz olabilir. Kullanılmayanlar 7 günde kendiliğinden düşer.' }); if (limited('iv' + U.id, 10, 864e5)) return J(res, 429, { error: 'Bugün çok fazla davet oluşturuldu.' }); invNew(U.id, 7); invPrune(); save(); return J(res, 200, { codes: mine(), invited: n }); }
  }
  if (M === 'POST' && p === '/api/ping') { return J(res, 200, { ok: 1 }); }
  if (PANO && (p === '/api/durak' || p.startsWith('/api/durak/'))) return await durakApi(req, res, p, M, U);
  if (PANO && (p === '/api/rooms' || p.startsWith('/api/room/'))) return await roomApi(req, res, p, M, U);
  if (PANO && (p === '/api/ilan' || p.startsWith('/api/ilan/') || p.startsWith('/api/places/'))) return await ilanApi(req, res, p, M, U);
  // belge yükleme
  if (M === 'POST' && (p === '/api/lic' || p === '/api/card')) {
    const fld = p === '/api/card' ? 'card' : 'lic';
    const buf = await body(req, 8 * 1024 * 1024); let ext = null;
    if (buf[0] === 0xff && buf[1] === 0xd8) ext = 'jpg'; else if (buf[0] === 0x89 && buf[1] === 0x50) ext = 'png'; else if (buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP') ext = 'webp'; else if (buf.slice(0, 4).toString() === '%PDF') ext = 'pdf';
    if (!ext) return J(res, 400, { error: 'Yalnızca fotoğraf (jpg, png) veya PDF yükleyin.' });
    const fn = U.id + '-' + now() + '.' + ext; fs.writeFileSync(path.join(DATA, 'uploads', fn), buf); if (U[fld]) { try { fs.unlinkSync(path.join(DATA, 'uploads', path.basename(U[fld]))); } catch (e) { } } U[fld] = fn; if (U.status === 'rejected') U.status = 'pending'; save();
    return J(res, 200, meOut(U));
  }
  const vm = p.match(/^\/api\/transfer\/(\w+)\/voice$/);
  if (M === 'POST' && vm) {
    const t = db.transfers[vm[1]];
    if (U.status !== 'approved' || !t || (t.a !== U.id && t.b !== U.id) || t.status !== 'matched') return J(res, 409, { error: 'Ses şu an kapalı.' });
    if (limited('vc' + U.id, 30, 60000)) return J(res, 429, { error: 'Çok sık konuşuldu' });
    const ct = String(req.headers['content-type'] || '').split(';')[0].trim();
    if (!/^audio\/(webm|mp4|ogg|mpeg|aac|x-m4a|wav|x-wav)$/.test(ct)) return J(res, 415, { error: 'Ses biçimi desteklenmiyor' });
    const buf = await body(req, 400 * 1024);
    if (buf.length < 200) return J(res, 400, { error: 'Ses çok kısa' });
    send(t.a === U.id ? t.b : t.a, 'voice', { from: U.name, mime: ct, b64: buf.toString('base64') });
    return J(res, 200, { ok: 1 });
  }
  const B = M === 'POST' ? JSON.parse((await body(req, 20000)).toString() || '{}') : {};
  if (M === 'POST' && p === '/api/loc') {
    const la = +B.lat, ln = +B.lng; if (!isFinite(la) || !isFinite(ln) || Math.abs(la) > 90 || Math.abs(ln) > 180) return J(res, 400, { error: 'Konum geçersiz' });
    U.lat = la; U.lng = ln; U.locAt = now();
    if (U.active && db.transfers[U.active]) { const t = db.transfers[U.active], o = t.a === U.id ? t.b : t.a; if (o) send(o, 'pos', { lat: la, lng: ln }); }
    return J(res, 200, { ok: 1 });
  }
  if (U.status !== 'approved') return J(res, 403, { error: 'Hesabınız henüz onaylanmadı.' });
  if (M === 'GET' && p === '/api/support') { const th = db.support[U.id] || { m: [], a: 0, u: 0 }; th.u = 0; save(); return J(res, 200, { msgs: th.m.slice(-100) }); }
  if (M === 'POST' && p === '/api/support') {
    const tx = clean(B.text, 500); if (!tx) return J(res, 400, { error: 'Mesaj boş' });
    if (limited('sp' + U.id, 20, 3600000)) return J(res, 429, { error: 'Çok fazla mesaj. Biraz sonra tekrar deneyin.' });
    const th = db.support[U.id] = db.support[U.id] || { m: [], a: 0, u: 0 }; th.m.push({ f: 'u', t: tx, ts: now() }); th.a++; if (th.m.length > 200) th.m.splice(0, th.m.length - 200); save();
    return J(res, 200, { msgs: th.m.slice(-100) });
  }
  if (M === 'POST' && p === '/api/avail') { U.avail = !!B.avail; if (U.avail) U.lastAct = now(); if (!U.avail) delete upos[U.id]; save(); return J(res, 200, meOut(U)); }
  if (M === 'POST' && p === '/api/report') {
    if (limited('rp' + U.id, 10, 3600000)) return J(res, 429, { error: 'Çok fazla bildirim' });
    db.reports.unshift({ id: rid(4), uid: U.id, name: U.name, phone: U.phone, tid: clean(B.tid, 20), reason: clean(B.reason, 40), note: clean(B.note, 300), ts: now() }); db.reports.length = Math.min(db.reports.length, 300); save(); return J(res, 200, { ok: 1 });
  }
  if (M === 'POST' && p === '/api/transfer') {
    if (U.active) return J(res, 409, { error: 'Zaten aktif bir transferiniz var.' });
    const semt = clean(B.semt, 40); if (!semt) return J(res, 400, { error: 'Semt seçin.' });
    if (U.role === 'T' && !B.inf) return J(res, 400, { error: 'Önce yolcuyu bilgilendirin.' });
    { const la = +B.lat, ln = +B.lng; if (isFinite(la) && isFinite(ln) && B.lat != null && Math.abs(la) <= 90 && Math.abs(ln) <= 180) { U.lat = la; U.lng = ln; U.locAt = now(); } }
    if (U.lat == null || now() - (U.locAt || 0) > 120000) return J(res, 400, { error: 'Konumunuz alınamadı. Konum iznini açın.' });
    const t = { id: rid(5), a: U.id, semt, dir: B.dir === 'av' ? 'av' : 'an', aLat: U.lat, aLng: U.lng, status: 'searching', created: now(), excl: [], fee: U.role === 'K' ? ST().katipFee : 0 };
    db.transfers[t.id] = t; U.active = t.id; startCalls(t, ST().radiusKm);
    return J(res, 200, meOut(U));
  }
  const m = p.match(/^\/api\/transfer\/(\w+)\/(\w+)$/);
  if (M === 'POST' && m) return transferAct(req, res, U, db.transfers[m[1]], m[2], B);
  return J(res, 404, { error: 'Bulunamadı' });
}

function transferAct(req, res, U, t, act, B) {
  if (!t) return J(res, 404, { error: 'Transfer bulunamadı' });
  const isA = t.a === U.id, isB = t.b === U.id;
  const out = () => J(res, 200, meOut(U));
  const bad = (m, c) => J(res, c || 409, { error: m });
  if (act === 'accept') {
    if (t.status !== 'searching' || !(t.calls || []).includes(U.id)) return bad('Çağrı artık geçerli değil. Başka taksici aldı.');
    if (U.active) return bad('Aktif transferiniz var.');
    clearTimeout(timers[t.id]); t.calls = (t.calls || []).filter(x => x !== U.id); endCalls(t, true); send(U.id, 'callEnd', { id: t.id, taken: false });
    t.calls = []; t.b = U.id; t.status = 'matched'; t.matchAt = now(); U.active = t.id; push(t); save(); return out();
  }
  if (act === 'decline') {
    if (t.status === 'searching') { t.calls = (t.calls || []).filter(x => x !== U.id); if (!t.calls.length) { clearTimeout(timers[t.id]); t.status = 'nomatch'; push(t); } }
    return out();
  }
  if (act === 'msg') {
    const ok = ['Geliyorum', 'Neredesin?', 'Vardım', 'Buradayım', 'Trafik var, biraz gecikirim'];
    const o = isA ? t.b : t.a; if (!o || !ok.includes(B.text) || ['done', 'cancelled'].includes(t.status)) return bad('Gönderilemedi');
    send(o, 'msg', { text: B.text, from: U.name }); return out();
  }
  if (!isA && !isB) return bad('Yetkiniz yok', 403);
  if (act === 'widen') { if (!isA || t.status !== 'nomatch') return bad('Geçersiz işlem'); startCalls(t, ST().wideKm); return out(); }
  if (act === 'cancel') {
    if (!isA || !['searching', 'nomatch', 'matched'].includes(t.status)) return bad('İptal edilemez'); clearTimeout(timers[t.id]); endCalls(t);
    const b = t.b; t.status = 'cancelled'; release(t.a, t); if (b) { release(b, t); send(b, 'info', { text: 'Yolcuyu devreden taksici transferi iptal etti.' }); } save(); return out();
  }
  if (act === 'giveup' || act === 'resend') { // B vazgeçti veya A "gelmedi" dedi
    if (!['matched'].includes(t.status) || (act === 'giveup' && !isB) || (act === 'resend' && !isA)) return bad('Geçersiz işlem');
    const b = t.b; t.excl = (t.excl || []).concat(b); t.b = null; release(b, t); if (act === 'resend') send(b, 'info', { text: 'Devreden taksici çağrıyı yeniden gönderdi.' });
    startCalls(t, ST().radiusKm); return out();
  }
  if (act === 'handed' || act === 'arrived') { // A "devrettim" veya B "yolcu bindi"
    if (t.status === 'matched') { t.status = 'pickup'; t.pickAt = now(); push(t); save(); }
    return out();
  }
  if (act === 'begin') {
    if (!isB || t.status !== 'pickup') return bad('Geçersiz işlem'); const ad = clean(B.adres, 160);
    if (ad.length < 5) return bad('Adres girmeden yolculuk başlamaz.', 400);
    t.adres = ad; t.status = 'ride'; t.rideAt = now(); if (U.avBefore === undefined) U.avBefore = U.avail; U.avail = false; push(t); save(); send(U.id, 'me', pubUser(U)); return out();
  }
  if (act === 'end') {
    if (!isB || t.status !== 'ride') return bad('Geçersiz işlem');
    const km = Math.max(0, Math.min(300, +B.km || 0)); t.km = +km.toFixed(1); t.dk = Math.max(1, Math.round((now() - t.rideAt) / 60000));
    { const fr = km >= 1 ? fareRange(km, t.dk, t.rideAt) : { lo: 0, hi: 0, night: false }; t.lo = fr.lo; t.hi = fr.hi; t.night = fr.night; } t.status = 'fare'; push(t); save(); return out();
  }
  if (act === 'fare') {
    if (!isB || t.status !== 'fare') return bad('Geçersiz işlem'); const tu = parseInt(B.tutar, 10);
    if (!tu || tu < 1 || tu > 99999) return bad('Tutarı yazın.', 400);
    if (t.lo > 0 && tu < t.lo * 0.9 && tu >= t.lo * 0.7 && !B.confirm) return J(res, 200, Object.assign(meOut(U), { warn: 'Tutar beklenenden düşük. Doğruysa tekrar onaylayın.' }));
    t.tutar = tu; t.flag = t.lo > 0 && (tu < t.lo * 0.7 || tu > t.hi * 1.4); t.status = 'done'; t.doneAt = now();
    const A = db.users[t.a];
    U.nB = (U.nB || 0) + 1; A.nA = (A.nA || 0) + 1;
    addHist(U, { t: 'B', semt: t.semt, tutar: tu }); addHist(A, { t: A.role === 'K' ? 'K' : 'A', semt: t.semt });
    if (t.flag) { db.reports.unshift({ id: rid(4), uid: U.id, name: U.name, phone: U.phone, tid: t.id, reason: 'Tutar şüpheli', note: (t.night ? 'Gece tarifesi. ' : '') + 'GPS ' + t.km + ' km, beklenen ' + t.lo + '-' + t.hi + ' ₺, girilen ' + tu + ' ₺', ts: now() }); }
    push(t); save(); return out();
  }
  if (act === 'rate') {
    const n = Math.round(+B.n); if (!(n >= 1 && n <= 5)) return bad('Puan 1-5', 400);
    if (isA && !t.rA && t.b && ['pickup', 'ride', 'fare', 'done'].includes(t.status)) { t.rA = n; const o = db.users[t.b]; o.rs += n; o.rn++; }
    else if (isB && !t.rB && t.status === 'done') { t.rB = n; const o = db.users[t.a]; o.rs += n; o.rn++; }
    else return bad('Puan verilemez');
    save(); push(t); return out();
  }
  if (act === 'close') { // kullanıcı bu transferden çıkar
    if (isB && ['matched', 'pickup', 'ride', 'fare'].includes(t.status)) return bad('Transfer sürüyor');
    release(U.id, t); if (t.status === 'nomatch' && isA) t.status = 'cancelled'; save(); return out();
  }
  return bad('Bilinmeyen işlem', 404);
}

// ---------- yönetici ----------
async function admin(req, res, p, M) {
  const B = M === 'POST' ? JSON.parse((await body(req, 20000)).toString() || '{}') : {};
  if (M === 'GET' && p === '/api/admin/state') {
    const users = Object.values(db.users).map(u => ({ id: u.id, role: u.role, name: u.name, phone: u.phone, plaka: u.plaka, durak: u.durak, status: u.status, lic: u.lic, card: u.card, code: u.role === 'K' ? u.code : undefined, count: (u.nA || 0) + (u.nB || 0), rating: u.rn ? +(u.rs / u.rn).toFixed(1) : null, created: u.created, verified: u.verified || 0, invitedBy: u.invitedBy ? ((db.users[u.invitedBy] || {}).name || 'Yönetim') : '', online: !!(clients.get(u.id) && clients.get(u.id).size) }));
    const transfers = Object.values(db.transfers).sort((a, b) => b.created - a.created).slice(0, 40).map(t => ({ id: t.id, a: (db.users[t.a] || {}).name, b: (db.users[t.b] || {}).name, semt: t.semt, status: t.status, km: t.km, tutar: t.tutar, flag: t.flag, created: t.created }));
    const threads = Object.keys(db.support).filter(id => db.users[id] && db.support[id].m.length).map(id => { const th = db.support[id], l = th.m[th.m.length - 1]; return { id, name: db.users[id].name, phone: db.users[id].phone, last: l.t, lastFrom: l.f, ts: l.ts, unread: th.a }; }).sort((a, b) => b.ts - a.ts);
    return J(res, 200, { users, transfers, reports: db.reports.slice(0, 60), settings: db.settings, threads, sos: db.sos.slice(0, 30), tlog: db.tlog, pano: PANO, roomrep: db.roomrep.slice(-30).reverse(), duraks: PANO ? Object.values(dkDb()).map(st => ({ id: st.id, name: st.name, radius: st.radius, founder: st.founder, lastLog: (st.log[0] || {}).ts || st.ts, q: st.q.map(e => ({ uid: e.uid, name: dkName(e.uid), plaka: dkPl(e.uid), ts: e.ts, out: !!e.out, obj: e.obj.length })), members: dkMembers(st).map(k => ({ uid: k, name: dkName(k), plaka: (db.users[k] || {}).plaka || '', role: db.dmem[k].role })) })) : [], invites: PANO ? Object.entries(db.invites || {}).sort((a, b) => b[1].at - a[1].at).slice(0, 40).map(([c, v]) => ({ code: c, by: v.by === 'admin' ? 'Yönetim' : dkName(v.by), at: v.at, exp: v.exp, used: v.used ? dkName(v.used) : '' })) : [], backup: { last: db.lastBackupMail || 0, ready: !!(process.env.BACKUP_PASS && (process.env.BACKUP_EMAIL || process.env.CONTROLLER_EMAIL)) }, ilanSon: PANO ? db.ilan.slice(-60).reverse().map(i => { const u = db.users[i.uid] || {}; return { id: i.id, ts: i.ts, name: u.name || 'Silinen', plaka: u.plaka || '', katip: !u.plaka, semt: i.semt, sebep: i.sebep ? SEBEP[i.sebep] : '', status: i.status }; }) : [], roomsAll: PANO ? roomList().map(r => ({ id: r.id, name: r.name, def: !!r.def, base: !!r.base, act: Math.max(r.ts || 0, r.act || 0), n: (db.rooms[r.id] || []).length, members: ((db.roomMem || {})[r.id] || []).length })) : [], ilan: db.ilan.slice(-40).reverse().map(i => ({ id: i.id, ts: i.ts, by: (db.users[i.uid] || {}).name, b: (db.users[i.b] || {}).name, yon: i.yon, semt: i.semt, status: i.status })) });
  }
  if (M === 'GET' && p.startsWith('/api/admin/lastotp/') && SMS === 'log') return J(res, 200, { code: lastCode.get(p.slice(19)) || null });
  if (M === 'GET' && p.startsWith('/api/admin/lic/')) {
    const fn = path.basename(p.slice(15)); const fp = path.join(DATA, 'uploads', fn); if (!fs.existsSync(fp)) return J(res, 404, { error: 'Yok' });
    const ext = path.extname(fn); res.writeHead(200, { 'content-type': ext === '.pdf' ? 'application/pdf' : ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg', 'cache-control': 'no-store' }); return fs.createReadStream(fp).pipe(res);
  }
  if (M === 'GET' && p.startsWith('/api/admin/support/')) { const id = p.slice(19), th = db.support[id]; if (!th) return J(res, 200, { msgs: [] }); th.a = 0; save(); return J(res, 200, { msgs: th.m.slice(-100) }); }
  if (M === 'POST' && p === '/api/admin/support') {
    const u = db.users[B.id], tx = clean(B.text, 500); if (!u || !tx) return J(res, 400, { error: 'Geçersiz' });
    const th = db.support[u.id] = db.support[u.id] || { m: [], a: 0, u: 0 }; th.m.push({ f: 'a', t: tx, ts: now() }); th.u++; save();
    send(u.id, 'support', { t: tx, ts: now() }); return J(res, 200, { msgs: th.m.slice(-100) });
  }
  if (M === 'GET' && p === '/api/admin/export') { const o = Object.assign({}, db, { sessions: undefined }); const buf = Buffer.from(JSON.stringify(o, null, 1)); res.writeHead(200, { 'content-type': 'application/json', 'content-disposition': 'attachment; filename="kopru-yedek-' + new Date().toISOString().slice(0, 10) + '.json"', 'cache-control': 'no-store' }); return res.end(buf); }
  if (M === 'POST' && p === '/api/admin/roommsg') {
    const a = db.rooms[B.room]; if (a) { const i = a.findIndex(k => k.id === B.mid); if (i > -1) a.splice(i, 1); }
    db.roomrep = db.roomrep.filter(r => r.mid !== B.mid); save(); for (const [uid] of clients) send(uid, 'room', { room: B.room, del: B.mid }); return J(res, 200, { ok: 1 });
  }
  if (M === 'GET' && p === '/api/admin/trafik') { tFlush(); const d = String(new URL(req.url, 'http://x').searchParams.get('d') || ''); if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return J(res, 200, { days: fs.readdirSync(TDIR).filter(f => f.endsWith('.log')).map(f => f.slice(0, 10)).sort().reverse() }); let b; try { b = fs.readFileSync(tFile(d)); } catch (e) { return J(res, 404, { error: 'Bu güne ait kayıt yok.' }); } res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8', 'content-disposition': 'attachment; filename="trafik-' + d + '.log"' }); return res.end(b); }
  // Plaka doğrulama: yönetim, taksicinin ruhsatındaki İBB karekodunu (veya ruhsatı) görerek işaretler. Belge görüntüsü saklanmaz; yalnızca doğrulandı bilgisi, tarihi tutulur.
  if (M === 'POST' && p === '/api/admin/verify') { const u = db.users[B.id]; if (!u) return J(res, 404, { error: 'Kullanıcı yok.' }); if (B.v) { u.verified = now(); } else delete u.verified; save(); return J(res, 200, { ok: 1 }); }
  if (M === 'POST' && p === '/api/admin/dk') {
    dkDb(); const st = db.duraks[B.sid]; if (!st) return J(res, 404, { error: 'Durak yok.' });
    if (B.op === 'unqueue') { dkRemove(st, B.uid, 'yönetim tarafından sıradan çıkarıldı'); }
    else if (B.op === 'kick') { if (db.dmem[B.uid] && db.dmem[B.uid].sid === st.id) { dkQuit(B.uid, 'yönetim tarafından duraktan çıkarıldı'); if (db.users[B.uid]) db.users[B.uid].durak = ''; } }
    else if (B.op === 'founder') { if (db.dmem[B.uid] && db.dmem[B.uid].sid === st.id) { if (db.dmem[st.founder]) db.dmem[st.founder].role = 'sofor'; st.founder = B.uid; db.dmem[B.uid].role = 'kurucu'; dkLog(st, dkName(B.uid) + ' yönetim tarafından kurucu yapıldı'); dkPush(st); } }
    else if (B.op === 'rename') { const n = clean(B.name, 30); if (n.length < 3) return J(res, 400, { error: 'Ad en az 3 harf.' }); st.name = n; for (const k of dkMembers(st)) db.users[k].durak = n; dkPush(st); }
    else if (B.op === 'delete') { for (const k of dkMembers(st)) { delete db.dmem[k]; delete dpos[k]; send(k, 'durak', {}); } delete db.duraks[st.id]; }
    else return J(res, 400, { error: 'Geçersiz işlem.' });
    save(); return J(res, 200, { ok: 1 });
  }
  if (M === 'POST' && p === '/api/admin/invite') { const c = invNew('admin', 30); save(); return J(res, 200, { code: c }); }
  if (M === 'POST' && p === '/api/admin/ilanclose') { const i = db.ilan.find(x => x.id === B.id); if (!i) return J(res, 404, { error: 'İlan yok.' }); i.status = 'closed'; broadcastPano(null, { kind: 'gone', id: i.id }); save(); return J(res, 200, { ok: 1 }); }
  if (M === 'POST' && p === '/api/admin/backupmail') { const ok = await backupMail(true); return J(res, ok ? 200 : 400, ok ? { ok: 1 } : { error: 'Gönderilemedi. Render’da BACKUP_PASS (en az 10 karakter), BACKUP_EMAIL veya CONTROLLER_EMAIL ve mail ayarlarını kontrol edin.' }); }
  if (M === 'POST' && p === '/api/admin/roomadd') { const name = clean(B.name, 30); if (name.length < 3) return J(res, 400, { error: 'Oda adı en az 3 harf.' }); const L = roomList(); if (L.some(r => r.name.toLocaleLowerCase('tr') === name.toLocaleLowerCase('tr'))) return J(res, 409, { error: 'Bu isimde oda var.' }); L.push({ id: rid(4), name, by: null, ts: now(), def: true }); save(); broadcastAll('rooms', {}); return J(res, 200, { ok: 1 }); }
  if (M === 'POST' && p === '/api/admin/roomkeep') { const r = roomList().find(x => x.id === B.id); if (!r || r.base) return J(res, 400, { error: 'Oda yok.' }); r.def = !!B.keep; if (!r.def) r.act = now(); save(); broadcastAll('rooms', {}); return J(res, 200, { ok: 1 }); }
  if (M === 'POST' && p === '/api/admin/roomdel') { roomList(); db.roomList = db.roomList.filter(r => r.id !== B.id || r.base); delete db.rooms[B.id]; if (db.roomMem) delete db.roomMem[B.id]; save(); broadcastAll('rooms', {}); return J(res, 200, { ok: 1 }); }
  if (M === 'POST' && p === '/api/admin/pin') {
    const u = db.users[B.id]; if (!u || !pwOk(B.pin)) return J(res, 400, { error: PW_MSG });
    u.pin = hashCode(u.phone, B.pin); for (const k in db.sessions) if (db.sessions[k].uid === u.id) delete db.sessions[k]; save(); return J(res, 200, { ok: 1 });
  }
  if (M === 'POST' && p === '/api/admin/phone') {
    const u = db.users[B.id], ph = normPhone(B.phone); if (!u || u.role !== 'T' || !ph) return J(res, 400, { error: 'Telefon geçersiz.' });
    if (Object.values(db.users).some(x => x.id !== u.id && x.phone === ph)) return J(res, 409, { error: 'Bu numara başka bir hesapta kayıtlı.' });
    if (u.active) return J(res, 409, { error: 'Aktif transferi var, bitince deneyin.' });
    u.phone = ph; for (const k in db.sessions) if (db.sessions[k].uid === u.id) delete db.sessions[k];
    const cl = clients.get(u.id); if (cl) { for (const r of cl) { try { r.write('event: info\ndata: ' + JSON.stringify({ text: 'Telefon numaranız yönetim tarafından değiştirildi. Yeni numarayla giriş yapın.' }) + '\n\n'); r.end(); } catch (e) { } } clients.delete(u.id); }
    save(); return J(res, 200, { ok: 1 });
  }
  if (M === 'POST' && p === '/api/admin/status') { const u = db.users[B.id]; if (!u || !['approved', 'rejected', 'suspended', 'pending'].includes(B.status)) return J(res, 400, { error: 'Geçersiz' }); u.status = B.status; if (B.status !== 'approved') { u.avail = false; } save(); send(u.id, 'me', pubUser(u)); return J(res, 200, { ok: 1 }); }
  if (M === 'POST' && p === '/api/admin/katip') {
    const ph = normPhone(B.phone), name = clean(B.name, 60); if (!ph || name.length < 3) return J(res, 400, { error: 'Ad ve telefon gerekli' });
    if (Object.values(db.users).some(x => x.phone === ph)) return J(res, 409, { error: 'Bu numara kayıtlı' });
    const code = rid(3).toUpperCase(); const u = { id: rid(6), role: 'K', phone: ph, name, plaka: '', durak: clean(B.durak, 40), code, status: 'approved', avail: false, rs: 0, rn: 0, nA: 0, nB: 0, hist: [], created: now() }; db.users[u.id] = u; save(); return J(res, 200, { code });
  }
  if (M === 'POST' && p === '/api/admin/sos') { const e = db.sos.find(x => x.id === B.id); if (e) { e.open = false; save(); } return J(res, 200, { ok: 1 }); }
  if (M === 'POST' && p === '/api/admin/delete') { const u = db.users[B.id]; if (!u || u.active) return J(res, 400, { error: 'Silinemez' }); delete db.users[B.id]; save(); return J(res, 200, { ok: 1 }); }
  if (M === 'POST' && p === '/api/admin/settings') {
    const s = db.settings, lim = { radiusKm: [0.5, 50], wideKm: [1, 100], callSec: [5, 30], tAcilis: [0, 1000], tKm: [1, 500], tDk: [0, 100], tBekle: [0, 100], tTol: [1, 60], tGece: [0, 200], geceBas: [0, 23], geceBit: [0, 23], katipFee: [0, 1000], locFreshSec: [30, 900] };
    const before = JSON.stringify([s.tAcilis, s.tKm, s.tDk, s.tGece]);
    for (const k in lim) if (B[k] !== undefined) { const v = +B[k]; if (isFinite(v) && v >= lim[k][0] && v <= lim[k][1]) s[k] = v; }
    if (before !== JSON.stringify([s.tAcilis, s.tKm, s.tDk, s.tGece])) { s.tTarih = now(); db.tlog.unshift({ ts: now(), acilis: s.tAcilis, km: s.tKm, dk: s.tDk, gece: s.tGece }); db.tlog.length = Math.min(db.tlog.length, 20); }
    save(); return J(res, 200, { settings: s });
  }
  return J(res, 404, { error: 'Bulunamadı' });
}

// açılışta takılı kalmış transferleri temizle
for (const id in db.transfers) { const t = db.transfers[id]; if (!['done', 'cancelled'].includes(t.status) && now() - t.created > 3 * 3600000) { t.status = 'cancelled'; } }
for (const id in db.users) { const u = db.users[id], t = u.active && db.transfers[u.active]; if (u.active && (!t || ['done', 'cancelled'].includes(t.status) || now() - t.created > 3 * 3600000)) { u.active = null; } if (u.avBefore !== undefined && !u.active) { u.avail = u.avBefore; u.avBefore = undefined; } }
for (const id in db.transfers) { const t = db.transfers[id]; if (t.status === 'searching') { t.status = 'nomatch'; } }
save();
// ---------- odalar (yazılı sohbet) ----------
const DEF_ROOMS = [{ id: 'genel', name: 'Genel sohbet' }, { id: 'ist', name: 'İstanbul Havalimanı' }, { id: 'saw', name: 'Sabiha Gökçen Havalimanı' }, { id: 'gece', name: 'Gece ekibi' }];
const ROOM_KEEP = 48 * 3600000, MAX_ROOMS = 300, lastVoice = {};
const VDIR = path.join(DATA, 'voice'); try { fs.mkdirSync(VDIR, { recursive: true }); } catch (e) { }
const VEXT = { 'audio/webm': 'webm', 'audio/mp4': 'm4a', 'audio/ogg': 'ogg', 'audio/mpeg': 'mp3', 'audio/aac': 'aac', 'audio/x-m4a': 'm4a', 'audio/wav': 'wav', 'audio/x-wav': 'wav' };
// sesli mesaj: dosyaya yazılır, 48 saat sonra silinir
function vSave(buf, mime, k, ref) { const id = rid(8); fs.writeFileSync(path.join(VDIR, id + '.' + (VEXT[mime] || 'webm')), buf); (db.vm = db.vm || {})[id] = { k, ref, mime, ts: now() }; return id; }
function vDel(id) { const v = db.vm && db.vm[id]; if (!v) return; try { fs.unlinkSync(path.join(VDIR, id + '.' + (VEXT[v.mime] || 'webm'))); } catch (e) { } delete db.vm[id]; }
function vSweep() { const t = now() - ROOM_KEEP; let ch = 0; for (const id in (db.vm || {})) if (db.vm[id].ts < t) { vDel(id); ch = 1; } if (ch) save(); }
setInterval(vSweep, 600000).unref(); setTimeout(vSweep, 5000).unref();
const ROOM_IDLE = 24 * 3600000; // kullanıcı odası 24 saat sessiz kalırsa kendiliğinden kapanır
function roomList() {
  if (!db.roomList) db.roomList = DEF_ROOMS.map(r => ({ id: r.id, name: r.name, by: null, ts: 0, def: true, base: true }));
  if (!db.roomV3) { db.roomV3 = 1; db.roomList = db.roomList.filter(r => r.id !== 'avrupa' && r.id !== 'anadolu'); }
  if (!db.roomV2) { db.roomV2 = 1; db.roomList = db.roomList.filter(r => r.id !== 'havalimani'); DEF_ROOMS.forEach(d => { const r = db.roomList.find(x => x.id === d.id); if (r) { r.base = true; r.def = true; } else db.roomList.push({ id: d.id, name: d.name, by: null, ts: 0, def: true, base: true }); }); const o = DEF_ROOMS.map(d => d.id); db.roomList.sort((a, b) => (o.indexOf(a.id) + 1 || 99) - (o.indexOf(b.id) + 1 || 99)); save(); }
  const t = now() - ROOM_IDLE, gone = db.roomList.filter(r => !r.def && Math.max(r.ts || 0, r.act || 0) < t);
  if (gone.length) { db.roomList = db.roomList.filter(r => !gone.includes(r)); gone.forEach(r => { delete db.rooms[r.id]; if (db.roomMem) delete db.roomMem[r.id]; }); save(); }
  return db.roomList;
}
function roomMsgs(id) { const a = (db.rooms[id] = db.rooms[id] || []); const t = now() - ROOM_KEEP; while (a.length && a[0].ts < t) a.shift(); return a; }
const inRoom = (rid_, uid) => ((db.roomMem = db.roomMem || {})[rid_] || []).includes(uid);
function broadcastRoom(rid_, ev, data, except) { for (const [uid] of clients) { const u = db.users[uid]; if (u && u.status === 'approved' && uid !== except && inRoom(rid_, uid)) send(uid, ev, data); } }
function broadcastAll(ev, data, except) { for (const [uid] of clients) { const u = db.users[uid]; if (u && u.status === 'approved' && uid !== except) send(uid, ev, data); } }
async function roomApi(req, res, p, M, U) {
  if (U.status !== 'approved') return J(res, 403, { error: 'Hesabınız askıda.' });
  if (M === 'GET' && p === '/api/rooms') return J(res, 200, { rooms: roomList().map(r => { const m = roomMsgs(r.id); const j = inRoom(r.id, U.id); return { id: r.id, name: r.name, def: !!r.def, act: Math.max(r.ts || 0, r.act || 0), mine: r.by === U.id, joined: j, members: ((db.roomMem || {})[r.id] || []).length, last: j && m.length ? m[m.length - 1].ts : 0, n: j ? m.length : 0 }; }) });
  if (M === 'POST' && p === '/api/rooms') {
    const bb = JSON.parse((await body(req, 2000)).toString() || '{}'); const name = clean(bb.name, 30);
    if (name.length < 3) return J(res, 400, { error: 'Oda adı en az 3 harf olmalı.' });
    const L = roomList(); if (L.length >= MAX_ROOMS) return J(res, 409, { error: 'Oda sayısı doldu (' + MAX_ROOMS + '). Mevcut odalara katılın.' });
    if (L.some(r => r.name.toLocaleLowerCase('tr') === name.toLocaleLowerCase('tr'))) return J(res, 409, { error: 'Bu isimde oda var.' });
    if (limited('rc' + U.id, 10, 3600000)) return J(res, 429, { error: 'Çok sık oda kuruldu. Biraz sonra tekrar deneyin.' });
    const r = { id: rid(4), name, by: U.id, ts: now() }; L.push(r); (db.roomMem = db.roomMem || {})[r.id] = [U.id]; save(); broadcastAll('rooms', {});
    return J(res, 200, { room: { id: r.id, name: r.name, mine: true, joined: true, members: 1, last: 0, n: 0 } });
  }
  const m = p.match(/^\/api\/room\/([a-z0-9]+)(?:\/(report|voice|join|leave))?$/); const room = m && roomList().find(r => r.id === m[1]); if (!room) return J(res, 404, { error: 'Oda yok.' });
  if (M === 'POST' && (m[2] === 'join' || m[2] === 'leave')) {
    db.roomMem = db.roomMem || {}; const a = (db.roomMem[room.id] = db.roomMem[room.id] || []);
    if (m[2] === 'join') { if (!a.includes(U.id)) a.push(U.id); } else db.roomMem[room.id] = a.filter(x => x !== U.id);
    save(); return J(res, 200, { ok: 1, joined: m[2] === 'join' });
  }
  if (!inRoom(room.id, U.id)) return J(res, 403, { error: 'Önce odaya katılın.' });
  if (M === 'POST' && m[2] === 'voice') {
    if (limited('rv' + U.id, 40, 60000)) return J(res, 429, { error: 'Çok sık konuşuldu.' });
    const ct = String(req.headers['content-type'] || '').split(';')[0].trim();
    if (!/^audio\/(webm|mp4|ogg|mpeg|aac|x-m4a|wav|x-wav)$/.test(ct)) return J(res, 415, { error: 'Ses biçimi desteklenmiyor' });
    const buf = await body(req, 400 * 1024); if (buf.length < 200) return J(res, 400, { error: 'Ses çok kısa' });
    lastVoice[room.id] = { uid: U.id, name: U.name, plaka: U.plaka, ts: now() };
    const vid = vSave(buf, ct, 'r', room.id);
    const x = { id: rid(5), uid: U.id, name: U.name, plaka: U.plaka, durak: U.durak || '', text: '', voice: vid, ts: now() };
    room.act = now(); roomMsgs(room.id).push(x); if (db.rooms[room.id].length > 300) db.rooms[room.id].shift(); save();
    broadcastRoom(room.id, 'rvoice', { room: room.id, from: U.name + ' · ' + ([U.plaka, U.durak].filter(Boolean).join(' · ') || 'üye'), mime: ct, b64: buf.toString('base64') }, U.id);
    broadcastRoom(room.id, 'room', { room: room.id, msg: { id: x.id, uid: x.uid, name: x.name, plaka: x.plaka, durak: x.durak, text: '', voice: '/api/vm/' + vid, ts: x.ts } });
    return J(res, 200, { ok: 1 });
  }
  if (M === 'GET' && !m[2]) return J(res, 200, { room: { id: room.id, name: room.name }, msgs: roomMsgs(room.id).slice(-80).map(x => ({ id: x.id, uid: x.uid, name: x.name, plaka: x.plaka, durak: x.durak, text: x.text, voice: x.voice ? '/api/vm/' + x.voice : undefined, ts: x.ts })) });
  const bb = JSON.parse((await body(req, 3000)).toString() || '{}');
  if (M === 'POST' && !m[2]) {
    const text = clean(bb.text, 280); if (!text) return J(res, 400, { error: 'Mesaj yazın.' });
    if (limited('rm' + U.id, 10, 30000)) return J(res, 429, { error: 'Biraz yavaş yazın.' });
    const x = { id: rid(5), uid: U.id, name: U.name, plaka: U.plaka, durak: U.durak || '', text, ts: now() };
    room.act = now(); roomMsgs(room.id).push(x); if (db.rooms[room.id].length > 300) db.rooms[room.id].shift(); save();
    broadcastRoom(room.id, 'room', { room: room.id, msg: { id: x.id, uid: x.uid, name: x.name, plaka: x.plaka, durak: x.durak, text: x.text, ts: x.ts } });
    return J(res, 200, { ok: 1, id: x.id });
  }
  if (M === 'POST' && m[2] === 'report') {
    let x = roomMsgs(room.id).find(k => k.id === bb.mid);
    if (!x && bb.voice) { const v = lastVoice[room.id]; if (v && now() - v.ts < 120000) x = { id: 'v' + v.ts, uid: v.uid, name: v.name, plaka: v.plaka, text: '(sesli konuşma, içerik kaydedilmedi)' }; }
    if (!x) return J(res, 404, { error: 'Mesaj yok.' });
    if (!db.roomrep.some(r => r.mid === x.id && r.by === U.id)) { db.roomrep.push({ id: rid(4), ts: now(), room: room.id, mid: x.id, uid: x.uid, name: x.name, plaka: x.plaka, text: x.text || '(sesli mesaj)', voice: x.voice, by: U.id }); if (db.roomrep.length > 200) db.roomrep.shift(); save(); }
    return J(res, 200, { ok: 1 });
  }
  return J(res, 404, { error: 'Bulunamadı' });
}
// ---------- devir panosu ----------
// yakınlık dalgaları: [başlangıç ms, yarıçap km]. Çağrı toplam 20 sn döner, halkalar büyüdükçe süre kısalır (5+4+4+4+3).
const RING_MS = 20000, WAVES = [[0, 1], [5000, 2], [9000, 3], [13000, 4], [17000, 5]], POS_FRESH = 5 * 60000, upos = {}; // upos: yalnızca bellekte, diske yazılmaz
const ILAN_TTL = RING_MS;
function kmBetween(a, b) { const R = 6371, r = x => x * Math.PI / 180, dl = r(b.lat - a.lat), dn = r(b.lng - a.lng), h = Math.sin(dl / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dn / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); }
function radiusNow(i) { const e = now() - i.ts; let r = 1; for (const [t, k] of WAVES) if (e >= t) r = k; return r; }
function distTo(i, uid) { const p = upos[uid]; return i.lat && p && now() - p.ts < POS_FRESH ? kmBetween({ lat: i.lat, lng: i.lng }, p) : null; }
function tierFor(i, uid) { if (!i.lat) return 1; const d = distTo(i, uid); if (d === null) return 5; return d > 5 ? 99 : Math.max(1, Math.ceil(d)); }
const CLAIM_FIRST = process.env.APP_CLAIM !== 'ilgi'; // pano: 10 dk, ilk kapan alır (APP_CLAIM=ilgi ile çoklu ilgi)
const ilanAlive = i => i.status === 'open' && now() - i.ts < RING_MS;
// Katiplerin aracı yoktur: ilan verir (iş paslar) ama ilan almaz.
const ilanVisible = (i, uid) => ilanAlive(i) && !!(db.users[uid] && db.users[uid].plaka) && tierFor(i, uid) <= radiusNow(i);
const ilanLive = i => ilanAlive(i) || (i.status === 'claimed' && now() - i.ts < 60 * 60000);
const MSGS = [];
function broadcastPano(except, data) { for (const [uid] of clients) { const u = db.users[uid]; if (u && u.status === 'approved' && uid !== except) send(uid, 'pano', data); } }
function ilanView(i, uid) {
  const po = db.users[i.uid] || {}, mine = i.uid === uid, ok = !mine && (i.ilgi || []).includes(uid);
  const dk = !mine && !ok ? distTo(i, uid) : null;
  const o = { id: i.id, semt: i.semt, ts: i.ts, left: Math.max(0, RING_MS - (now() - i.ts)), km: dk === null ? null : Math.round(dk * 10) / 10, status: i.status, mine, ilgilendi: ok, by: { name: po.name, plaka: po.plaka, durak: po.durak, ok: !!po.verified }, hasPin: !!(i.lat && i.lng) };
  if (mine) { o.ilgi = (i.ilgi || []).map(id => db.users[id]).filter(Boolean).map(u => ({ name: u.name, plaka: u.plaka, phone: u.phone, durak: u.durak || '', ok: !!u.verified })); if (i.sebep) o.sebep = i.sebep; } // sebep yalnızca ilan sahibine
  if (ok) { o.other = { name: po.name, plaka: po.plaka, phone: po.phone, ok: !!po.verified }; if (i.lat && i.lng) o.pin = { lat: i.lat, lng: i.lng }; }
  return o;
}
async function ilanApi(req, res, p, M, U) {
  if (U.status !== 'approved') return J(res, 403, { error: 'Hesabınız henüz onaylanmadı.' });
  const mine = () => db.ilan.find(i => i.uid === U.id && ilanLive(i));
  if (M === 'GET' && p === '/api/ilan') {
    const list = db.ilan.filter(i => ((U.avail && ilanVisible(i, U.id)) || (i.status === 'claimed' && (i.ilgi || []).includes(U.id) && ilanLive(i))) && i.uid !== U.id).sort((a, b) => b.ts - a.ts).slice(0, 50).map(i => ilanView(i, U.id));
    const m = mine(); return J(res, 200, { list, mine: m ? ilanView(m, U.id) : null, ttl: ILAN_TTL });
  }
  const vo = p.match(/^\/api\/ilan\/([a-f0-9]+)\/voice$/);
  if (M === 'POST' && vo) {
    const x = db.ilan.find(k => k.id === vo[1]); const taker = x && (x.ilgi || []).includes(U.id);
    if (!x || x.status !== 'claimed' || (x.uid !== U.id && !taker)) return J(res, 409, { error: 'Ses şu an kapalı.' });
    if (limited('cv' + U.id, 40, 60000)) return J(res, 429, { error: 'Çok sık konuşuldu.' });
    const ct = String(req.headers['content-type'] || '').split(';')[0].trim();
    if (!/^audio\/(webm|mp4|ogg|mpeg|aac|x-m4a|wav|x-wav)$/.test(ct)) return J(res, 415, { error: 'Ses biçimi desteklenmiyor' });
    const buf = await body(req, 400 * 1024); if (buf.length < 200) return J(res, 400, { error: 'Ses çok kısa' });
    const to = x.uid === U.id ? (x.ilgi || []) : [x.uid];
    const vid = vSave(buf, ct, 'c', x.id); x.chat = x.chat || []; const c = { u: U.id, t: '', v: vid, ts: now() }; x.chat.push(c); if (x.chat.length > 100) x.chat.shift(); save();
    to.forEach(id => send(id, 'cvoice', { id: x.id, from: U.name, mime: ct, b64: buf.toString('base64'), voice: '/api/vm/' + vid, ts: c.ts })); return J(res, 200, { ok: 1, voice: '/api/vm/' + vid, ts: c.ts });
  }
  const bb = M === 'POST' ? JSON.parse((await body(req, 2000)).toString() || '{}') : {};
  const lc = p.match(/^\/api\/ilan\/([a-f0-9]+)\/loc$/);
  if (M === 'POST' && lc) {
    const x = db.ilan.find(k => k.id === lc[1]); if (!x || x.uid !== U.id || x.status !== 'claimed') return J(res, 409, { error: 'Konum şu an kapalı.' });
    const la = +bb.lat, ln = +bb.lng; if (!(isFinite(la) && isFinite(ln) && Math.abs(la) <= 90 && Math.abs(ln) <= 180 && (la || ln))) return J(res, 400, { error: 'Konum geçersiz.' });
    if (limited('lc' + U.id, 12, 60000)) return J(res, 429, { error: 'Çok sık.' });
    x.lat = la; x.lng = ln; (x.ilgi || []).forEach(id => send(id, 'pano', { kind: 'loc' })); return J(res, 200, { ok: 1 });
  }
  if (M === 'POST' && p === '/api/ilan') {
    if (limited('il' + U.id, 8, 3600000)) return J(res, 429, { error: 'Saatte en fazla 8 ilan verebilirsiniz.' });
    if (mine()) return J(res, 409, { error: 'Açık bir ilanınız var. Önce onu kapatın.' });
    const semt = clean(bb.semt, 40); // isteğe bağlı: adressiz çağrı olabilir
    if (!U.avail) return J(res, 409, { error: 'Önce çevrimiçi olun.' });
    if (bb.inf !== true) return J(res, 400, { error: 'Yolcuyu bilgilendirdiğinizi onaylayın.' });
    const sebep = SEBEP[bb.sebep] ? bb.sebep : null;
    if (U.plaka && !sebep) return J(res, 400, { error: 'Devir sebebini seçin.' });
    const lat = +bb.lat, lng = +bb.lng, ok = isFinite(lat) && isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && (lat || lng);
    const i = { id: rid(5), uid: U.id, semt, sebep, lat: ok ? lat : null, lng: ok ? lng : null, ts: now(), status: 'open', ilgi: [] };
    db.ilan.push(i); if (db.ilan.length > 300) db.ilan = db.ilan.slice(-300); save();
    const notify = k => { if (!ilanAlive(i)) return; for (const [uid] of clients) { if (uid === i.uid) continue; const u = db.users[uid]; if (!u || u.status !== 'approved' || !u.avail || !u.plaka) continue; const tr = tierFor(i, uid); if (k === 1 ? tr <= 1 : tr === k) send(uid, 'pano', { kind: 'new', semt: i.semt }); } };
    WAVES.forEach(([t, k]) => t === 0 ? notify(k) : setTimeout(() => notify(k), t));
    setTimeout(() => { if (i.status === 'open') { i.status = 'expired'; i.lat = null; i.lng = null; save(); send(i.uid, 'pano', { kind: 'expired' }); broadcastPano(i.uid, { kind: 'gone', id: i.id }); } }, RING_MS + 300);
    return J(res, 200, { mine: ilanView(i, U.id) });
  }
  if (M === 'POST' && (p === '/api/places/ac' || p === '/api/places/pick')) {
    if (!GKEY) return J(res, 404, { error: 'Adres önerisi kapalı.' });
    const tok = String(bb.tok || '');
    if (!/^[a-zA-Z0-9-]{16,64}$/.test(tok)) return J(res, 400, { error: 'Geçersiz istek.' });
    if (p === '/api/places/pick') { const id = String(bb.id || ''); if (!/^[A-Za-z0-9_-]{10,300}$/.test(id)) return J(res, 400, { error: 'Geçersiz yer.' }); const r = await gPlaces('GET', 'places/' + id + '?sessionToken=' + encodeURIComponent(tok) + '&languageCode=tr', null, 'id'); return J(res, 200, { ok: !!r }); }
    const q = clean(bb.q, 60); if (q.length < 3) return J(res, 200, { list: [] });
    if (limited('pl' + U.id, 120, 3600000) || placesDay() > PLACES_MAX) return J(res, 200, { list: [], off: true });
    const r = await gPlaces('POST', 'places:autocomplete', { input: q, sessionToken: tok, languageCode: 'tr', regionCode: 'tr', includedRegionCodes: ['tr'], locationRestriction: { rectangle: { low: { latitude: 40.80, longitude: 27.95 }, high: { latitude: 41.60, longitude: 29.95 } } } });
    const list = ((r && r.suggestions) || []).map(x => x.placePrediction).filter(Boolean).slice(0, 5).map(x => ({ id: x.placeId, main: (x.structuredFormat && x.structuredFormat.mainText && x.structuredFormat.mainText.text) || (x.text && x.text.text) || '', sub: (x.structuredFormat && x.structuredFormat.secondaryText && x.structuredFormat.secondaryText.text) || '' }));
    return J(res, 200, { list });
  }
  const mg = p.match(/^\/api\/ilan\/([a-f0-9]+)\/(msg|chat)$/);
  if (mg) {
    const x = db.ilan.find(k => k.id === mg[1]);
    const taker = x && (x.ilgi || []).includes(U.id), owner = x && x.uid === U.id;
    if (!x || x.status !== 'claimed' || !ilanLive(x) || !(taker || owner)) return J(res, 403, { error: 'Yetkiniz yok.' });
    x.chat = x.chat || [];
    if (M === 'GET' && mg[2] === 'chat') return J(res, 200, { msgs: x.chat.map(c => ({ mine: c.u === U.id, text: c.t || '', voice: c.v ? '/api/vm/' + c.v : undefined, ts: c.ts })) });
    if (M === 'POST' && mg[2] === 'msg') {
      const tx = String(bb.text || '').replace(/\s+/g, ' ').trim().slice(0, 200); if (!tx) return J(res, 400, { error: 'Mesaj yazın.' });
      if (limited('mg' + U.id, 60, 600000)) return J(res, 429, { error: 'Çok fazla mesaj.' });
      const c = { u: U.id, t: tx, ts: now() }; x.chat.push(c); if (x.chat.length > 100) x.chat.shift(); save();
      const to = owner ? (x.ilgi || []) : [x.uid];
      to.forEach(id => send(id, 'pano', { kind: 'msg', id: x.id, from: U.name, text: tx, ts: c.ts })); return J(res, 200, { ok: 1, ts: c.ts });
    }
  }
  const m = p.match(/^\/api\/ilan\/([a-f0-9]+)\/(claim|close)$/); const i = m && db.ilan.find(x => x.id === m[1]);
  if (M === 'POST' && i) {
    if (m[2] === 'claim') {
      if (i.uid === U.id) return J(res, 400, { error: 'Kendi ilanınızı kabul edemezsiniz.' });
      if (!U.plaka) return J(res, 403, { error: 'Katipler ilan alamaz, yalnızca ilan verebilir.' });
      if (!U.avail) return J(res, 409, { error: 'Çevrimdışısınız.' });
      if (!ilanVisible(i, U.id)) return J(res, 409, { error: i.status === 'claimed' ? 'Başkası aldı.' : 'İlan artık açık değil.' });
      if (limited('ig' + U.id, 40, 3600000)) return J(res, 429, { error: 'Çok fazla deneme.' });
      i.ilgi = i.ilgi || []; if (!i.ilgi.includes(U.id)) { i.ilgi.push(U.id); if (CLAIM_FIRST) { i.status = 'claimed'; broadcastPano(U.id, { kind: 'gone', id: i.id }); } save(); send(i.uid, 'pano', { kind: CLAIM_FIRST ? 'alindi' : 'ilgi', by: U.name }); }
      return J(res, 200, { ilan: ilanView(i, U.id) });
    }
    if (i.uid !== U.id) return J(res, 403, { error: 'Yetkiniz yok.' });
    const was = i.status; i.status = 'closed'; i.closeAt = now(); i.lat = null; i.lng = null; save();
    if (was === 'open') broadcastPano(U.id, { kind: 'gone', id: i.id });
    else if (was === 'claimed') (i.ilgi || []).forEach(id => send(id, 'pano', { kind: 'closed' }));
    return J(res, 200, { ok: 1 });
  }
  return J(res, 404, { error: 'Bulunamadı' });
}
// günlük yedek (son 7 gün)
function backup() { try { const d = path.join(DATA, 'backup'); fs.mkdirSync(d, { recursive: true }); if (fs.existsSync(DBF)) fs.copyFileSync(DBF, path.join(d, 'db-' + new Date().toISOString().slice(0, 10) + '.json')); fs.readdirSync(d).sort().slice(0, -7).forEach(f => fs.unlinkSync(path.join(d, f))); } catch (e) { console.log('yedek hatası', e.message); } }
setTimeout(backup, 60000).unref(); setInterval(backup, 864e5).unref();
// Haftalık yedek maili: veritabanı sıkıştırılır ve BACKUP_PASS ile AES-256-GCM şifrelenir, BACKUP_EMAIL (yoksa CONTROLLER_EMAIL) adresine gider.
// Şifresiz kişisel veri maille gönderilmez: BACKUP_PASS yoksa mail atılmaz. Açmak için: node tools/yedek-ac.js dosya.ttb şifre
function backupEnc(pass) { const raw = zlib.gzipSync(fs.readFileSync(DBF)), salt = crypto.randomBytes(16), iv = crypto.randomBytes(12), key = crypto.scryptSync(pass, salt, 32), c = crypto.createCipheriv('aes-256-gcm', key, iv), enc = Buffer.concat([c.update(raw), c.final()]); return Buffer.concat([Buffer.from('TTB1'), salt, iv, c.getAuthTag(), enc]); }
async function backupMail(force) {
  const to = process.env.BACKUP_EMAIL || process.env.CONTROLLER_EMAIL, pass = process.env.BACKUP_PASS;
  if (!to || !pass || pass.length < 10 || !fs.existsSync(DBF)) { if (force) console.log('Yedek maili atılmadı: BACKUP_PASS (en az 10 karakter) ve BACKUP_EMAIL/CONTROLLER_EMAIL gerekli.'); return false; }
  if (!force && db.lastBackupMail && now() - db.lastBackupMail < 7 * 864e5) return false;
  const d = new Date().toISOString().slice(0, 10), b64 = backupEnc(pass).toString('base64');
  const ok = await mailSend(to, BRAND.name + ' haftalık yedek ' + d, 'Ekteki dosya ' + BRAND.name + ' veritabanının şifreli yedeğidir (' + d + '). Açmak için şifre gerekir. Bu maili silmeyin, güvenli bir klasörde saklayın.\n\nKişi sayısı: ' + Object.keys(db.users).length + ' · Durak: ' + Object.keys(db.duraks || {}).length + '\nNot: Sesli mesajlar ve 5651 trafik kayıtları bu yedeğe dahil değildir; onlar sunucu diskinde durur.', { name: 'taksi-yedek-' + d + '.ttb', b64 });
  if (ok) { db.lastBackupMail = now(); save(); } return ok;
}
setTimeout(() => backupMail(false), 120000).unref(); setInterval(() => backupMail(false), 6 * 3600000).unref();
server.listen(PORT, () => console.log(BRAND.name + ' çalışıyor: http://localhost:' + PORT + '  (yönetici: /admin)'));
