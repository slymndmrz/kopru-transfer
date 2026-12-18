(function () {
'use strict';
var AN = ['Kadıköy', 'Üsküdar', 'Ataşehir', 'Maltepe', 'Kartal', 'Ümraniye', 'Beykoz', 'Pendik'];
var AV = ['Beşiktaş', 'Şişli', 'Beyoğlu', 'Sarıyer', 'Fatih', 'Bakırköy', 'Beylikdüzü', 'Esenyurt'];
var DURAK = ['Etiler', 'Levent', 'Ortaköy', 'Beşiktaş', 'Nişantaşı', 'Kozyatağı', 'Altunizade', 'Üsküdar'];
var $a = document.getElementById('app'), $t = document.getElementById('toast'), tt;
var S = { semtQ: '', newRoom: '', dis: {}, rvoice: null, rooms: [], rseen: (function () { try { return JSON.parse(localStorage.getItem('rseen') || '{}'); } catch (e) { return {}; } })(), rm: { id: '', msgs: [] }, say: '', pin: '', email: '', pn: { list: [], mine: null }, pnPin: true, me: null, tr: null, call: null, nav: 'home', auth: 'login', err: '', busy: false, online: true, geo: 'wait', pos: null,
  phone: '', code: '', sup: [], supText: '', supUnread: 0, otpCode: '', otpAt: 0, ack: false, terms: false, loc: false, mk: false, view: null, izin: localStorage.getItem('izin') === '1', cfg: {}, talking: false, voiceQ: [], name: '', plaka: '', durak: '', consent: false, dir: 'an', semt: '', q: '', inf: false, adres: '', tutar: '', warn: '', rsn: '', note: '', km: 0, upl: '' };
var es = null, lastKey = '', lastLoc = 0, last = null, wl = null, ac = null, deferred = null;

function toast(m) { $t.textContent = m; $t.classList.add('show'); clearTimeout(tt); tt = setTimeout(function () { $t.classList.remove('show'); }, 2400); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function api(m, p, b) {
  return fetch('/api' + p, { method: m, credentials: 'same-origin', headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined })
    .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { j.error = j.error || 'Hata'; j._s = r.status; if (r.status === 401 && S.me && p !== '/login') { S.me = null; S.tr = null; S.call = null; S.auth = 'login'; if (es) es.close(); es = null; draw(true); } } return j; }); })
    .catch(function () { return { error: 'Bağlantı yok. İnterneti kontrol edin.' }; });
}
function apply(j) { if (j.me) { S.me = j.me; S.supUnread = j.me.supUnread || 0; } if ('tr' in j) { S.tr = j.tr; trChanged(); } }
function trChanged() { if (S.tr && S.tr.status === 'ride') { var k = 'km' + S.tr.id; if (S.kmId !== S.tr.id) { S.kmId = S.tr.id; S.km = +localStorage.getItem(k) || 0; } } }

// ---------- logo, harita çizimleri ----------
function appName() { return (S.cfg && S.cfg.name) || 'Köprü Transfer'; }
function logo(n) { return '<img class="logo" src="/logo.svg" width="' + n + '" height="' + n + '" alt="' + esc(appName()) + '">'; }
var ROADS = ['M-10 300 L120 255 L190 330', 'M20 40 L110 120 L134 190 L100 260', 'M0 160 L120 175', 'M250 250 L360 330', 'M260 60 L330 130 L360 200', 'M255 236 L300 300 L330 380'];
function tx(p, d, r) { return '<g><rect x="-8" y="-4.5" width="16" height="9" rx="3.5" fill="#ffc222" stroke="#173653" stroke-width="1.3"/><animateMotion dur="' + d + 's" repeatCount="' + r + '" path="' + p + '" rotate="auto"' + (r === '1' ? ' fill="freeze"' : '') + '/></g>'; }
function pin(x, y, pulse) { return (pulse ? '<circle cx="' + x + '" cy="' + y + '" r="10" fill="none" stroke="#173653" stroke-width="2"><animate attributeName="r" values="10;70" dur="2.4s" repeatCount="indefinite"/><animate attributeName="opacity" values=".6;0" dur="2.4s" repeatCount="indefinite"/></circle>' : '') + '<circle cx="' + x + '" cy="' + y + '" r="9" fill="#173653" stroke="#fff" stroke-width="3"/>'; }
function base(o, dy) {
  var r = ROADS.map(function (d, i) { return '<path d="' + d + '" fill="none" stroke="var(--road)" stroke-width="' + (i % 2 ? 7 : 5) + '" stroke-linecap="round"/>'; }).join('');
  return '<svg viewBox="0 ' + (dy || 0) + ' 360 380" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect y="-200" width="360" height="900" fill="var(--land)"/><ellipse cx="50" cy="110" rx="34" ry="22" fill="var(--park)"/><ellipse cx="300" cy="190" rx="30" ry="20" fill="var(--park)"/><polygon points="274,-200 374,-200 86,600 -14,600" fill="var(--water)"/>' + r + '<path d="M100 176L260 235" stroke="#173653" stroke-width="7" stroke-linecap="round"/><path d="M100 176L260 235" stroke="#fff" stroke-width="2" stroke-dasharray="4 5"/>' + tx(ROADS[0], 16, 'indefinite') + tx(ROADS[1], 20, 'indefinite') + tx(ROADS[3], 14, 'indefinite') + tx('M100 176L260 235', 11, 'indefinite') + (o || '') + '</svg>';
}
// Ana akış haritası: tam ekran, köprü üstte, iki yönlü yoğun trafik.
function mainMap() {
  var r = [2, 4].map(function (i) { return '<path d="' + ROADS[i] + '" fill="none" stroke="var(--road)" stroke-width="' + (i % 2 ? 7 : 5) + '" stroke-linecap="round"/>'; }).join('');
  // köprü ekseni: (-20,131.7) → (380,279.3); şeritler eksene dik 4.2 birim kaydırılmış
  var A = 'M-18.6 127.8L381.4 275.4', B = 'M378.6 283.2L-21.4 135.6', COL = ['#ffc222', '#ffc222', '#cfd8e1', '#ffc222', '#ffc222', '#7f97ad', '#ffc222', '#ffc222', '#e8edf2', '#ffc222', '#ffc222'];
  function lane(p, n, dur, off) { var h = ''; for (var i = 0; i < n; i++) h += '<g><rect x="-6" y="-3.3" width="12" height="6.6" rx="2.6" fill="' + COL[(i + off) % COL.length] + '" stroke="#173653" stroke-width="1"/><animateMotion dur="' + dur + 's" begin="-' + (i * dur / n).toFixed(2) + 's" repeatCount="indefinite" path="' + p + '" rotate="auto"/></g>'; return h; }
  return '<svg viewBox="0 95 360 380" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect y="-200" width="360" height="900" fill="var(--land)"/><ellipse cx="50" cy="110" rx="34" ry="22" fill="var(--park)"/><ellipse cx="300" cy="190" rx="30" ry="20" fill="var(--park)"/><polygon points="274,-200 374,-200 86,600 -14,600" fill="var(--water)"/>' + r +
    '<path d="M-20 131.7L380 279.3" stroke="#173653" stroke-width="17" stroke-linecap="butt"/><path d="M-20 131.7L380 279.3" stroke="#fff" stroke-width="1.4" stroke-dasharray="6 6"/>' +
    lane(A, 14, 30, 0) + lane(B, 14, 34, 3) + '</svg>';
}
function heroBig() {
  // Köprüde yoğun, aralıksız trafik: iki şeritte 16'şar araç, çoğu taksi, hepsi yavaş akar, stop lambaları yanıp söner.
  var h = '', N = 16, DUR = 96, COL = ['#ffc222', '#ffc222', '#ffc222', '#ffc222', '#7f97ad', '#ffc222', '#cfd8e1', '#ffc222', '#ffc222', '#e8edf2', '#ffc222', '#5d7790', '#ffc222', '#ffc222', '#cfd8e1', '#ffc222'];
  [0, 1].forEach(function (lane) {
    var rev = lane === 1, y = rev ? 284 : 270;
    for (var n = 0; n < N; n++) {
      var c = COL[(n * 5 + lane * 7) % N], taxi = c === '#ffc222', beg = -(n * DUR / N) - (rev ? DUR / N / 2 : 0);
      h += '<g><g' + (rev ? ' transform="scale(-1 1)"' : '') + '><rect x="-11" y="-5" width="22" height="10" rx="3.5" fill="' + c + '"/>' + (taxi ? '<rect x="-3" y="-8" width="7" height="3.5" rx="1" fill="#ffc222" stroke="#173653" stroke-width=".8"/>' : '') + '<rect x="-11" y="-3.5" width="2.5" height="7" fill="#ff3b3b"><animate attributeName="opacity" values="1;.35;1" dur="' + (1.6 + (n % 4) * .4) + 's" repeatCount="indefinite"/></rect><rect x="8.5" y="-3.5" width="2.5" height="7" fill="#fff6c8"/></g><animateMotion dur="' + DUR + 's" begin="' + beg + 's" repeatCount="indefinite" path="' + (rev ? 'M400 ' + y + ' L-40 ' + y : 'M-40 ' + y + ' L400 ' + y) + '"/></g>';
    }
  });
  return '<div class="hcard" style="background:none"><svg viewBox="0 66 360 290" preserveAspectRatio="xMidYMid slice" style="position:absolute;inset:0;width:100%;height:100%" role="img" aria-label="Trafikli köprü"><defs><linearGradient id="hg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a1c2f"/><stop offset=".75" stop-color="#17395a"/><stop offset="1" stop-color="#0f2b45"/></linearGradient></defs><rect width="360" height="380" fill="url(#hg)"/><rect y="304" width="360" height="80" fill="#0b2237"/><rect x="96" y="70" width="8" height="236" fill="#fff"/><rect x="256" y="70" width="8" height="236" fill="#fff"/><path d="M100 74 Q180 250 260 74" stroke="#fff" stroke-width="3" fill="none"/><path d="M100 74 L-10 262 M260 74 L370 262" stroke="#fff" stroke-width="2.5" fill="none"/><rect x="-10" y="260" width="380" height="36" fill="#dfe7ee"/><line x1="-10" y1="277" x2="370" y2="277" stroke="#9aa8b8" stroke-width="1.5" stroke-dasharray="8 8"/>' + h + '</svg></div>';
}
function heroSmall() { return '<div class="hero small">' + logo(70) + '<div class="hname">' + esc(appName()) + '</div></div>'; }

// ---------- yardımcılar ----------
function E() { return S.err ? '<div class="err" role="alert">' + esc(S.err) + '</div>' : ''; }
function stars(done) { return '<div class="grid" style="grid-template-columns:repeat(5,1fr)">' + [1, 2, 3, 4, 5].map(function (n) { return '<button data-a="rate" data-v="' + n + '" ' + (done ? 'disabled' : '') + ' class="' + (done >= n ? 'on' : '') + '" aria-label="' + n + ' yıldız" style="font-size:22px">' + (done >= n ? '★' : '☆') + '</button>'; }).join('') + '</div>'; }
function fmtD(ts) { var d = new Date(ts), n = new Date(); var hm = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); return d.toDateString() === n.toDateString() ? 'Bugün ' + hm : d.getDate() + '.' + (d.getMonth() + 1) + ' ' + hm; }
function tel(p) { return p ? '+90' + p : ''; }
function plate(p) { return '<div class="plate">' + esc(p || '—') + '</div>'; }
function navLinks(lat, lng, label) {
  if (lat == null) return '';
  return '<div class="chips wrap"><a class="xs" style="text-decoration:none" href="https://yandex.com/maps/?rtext=~' + lat + ',' + lng + '&rtt=auto" target="_blank" rel="noopener">Yandex Haritalar</a><a class="xs" style="text-decoration:none" href="https://www.google.com/maps/dir/?api=1&destination=' + lat + ',' + lng + '&travelmode=driving" target="_blank" rel="noopener">Google Haritalar</a></div>';
}
function contact(o) {
  var h = '<div class="chips wrap">';
  if (o && o.phone) h += '<a class="xs" style="text-decoration:none" href="tel:' + tel(o.phone) + '">Ara</a><a class="xs" style="text-decoration:none" href="https://wa.me/90' + o.phone + '" target="_blank" rel="noopener">WhatsApp</a>';
  return h + '</div>';
}
function msgs(list) { return '<div class="chips wrap">' + list.map(function (m) { return '<button data-a="msg" data-v="' + esc(m) + '">' + esc(m) + '</button>'; }).join('') + '</div>'; }
function ctx() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { } return ac; }
function tone(f, t0, d, vol, type) { if (!ctx()) return; var o = ac.createOscillator(), g = ac.createGain(), s0 = ac.currentTime + t0; o.type = type || 'sine'; o.frequency.value = f; o.connect(g); g.connect(ac.destination); g.gain.setValueAtTime(0.0001, s0); g.gain.exponentialRampToValueAtTime(vol, s0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, s0 + d); o.start(s0); o.stop(s0 + d + 0.05); }
// Telifsiz: bu iki kısa melodi bu uygulama için üretildi, hazır bir parça kullanılmadı.
var MEL = { ring: { len: 3.4, vol: 0.13, type: 'sine', n: [[523.25, 0, .26], [659.25, .3, .26], [783.99, .6, .26], [1046.5, .9, .6]] },
  call: { len: 4, vol: 0.3, type: 'sine', n: [[784, 0, .5], [1568, 0, .5], [988, .35, .5], [1976, .35, .5], [1175, .7, .5], [2349, .7, .5], [1568, 1.05, .9], [3136, 1.05, .9], [784, 2, .5], [1568, 2, .5], [988, 2.35, .5], [1976, 2.35, .5], [1175, 2.7, .5], [2349, 2.7, .5], [1568, 3.05, .9], [3136, 3.05, .9]] },
  taken: { len: 0, vol: 0.28, type: 'sine', n: [[523.25, 0, .18], [659.25, .15, .18], [783.99, .3, .18], [1046.5, .45, .7], [2093, .45, .5]] },
  // Mesaj: "Tık tık" · Durak sıra sende: "Alarm" (iki kez çalar). Sahibin ses seçimi, 17.12.2026.
  msg: { len: 0, vol: 0.3, type: 'triangle', n: [[1500, 0, .06], [1500, .13, .06]] },
  sira: { len: 0, vol: 0.12, type: 'square', n: [[880, 0, .16], [660, .18, .16], [880, .36, .16], [660, .54, .16], [880, .72, .16], [660, .9, .16], [880, 1.5, .16], [660, 1.68, .16], [880, 1.86, .16], [660, 2.04, .16], [880, 2.22, .16], [660, 2.4, .16]] } };
var snd = { on: localStorage.getItem('snd') !== '0', cur: null, t: null };
function stopMel() { clearTimeout(snd.t); snd.cur = null; vib(0); }
function melody(name) { if (snd.cur === name) return; stopMel(); if (!name || !snd.on) return; snd.cur = name; var m = MEL[name]; (function play() { if (snd.cur !== name) return; m.n.forEach(function (x) { tone(x[0], x[1], x[2], m.vol, m.type); }); if (name === 'call') vib([600, 150, 600, 150, 600, 150, 600, 150, 600, 150, 600]); snd.t = setTimeout(play, m.len * 1000); })(); }
function chime(name) { var m = MEL[name]; if (m && snd.on) m.n.forEach(function (x) { tone(x[0], x[1], x[2], m.vol, m.type); }); }
function beep() { [0, .2].forEach(function (d) { tone(880, d, .15, .2, 'sine'); }); }
function vib(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) { } }
function dl() { var q = S.q.toLocaleLowerCase('tr'), L = (S.dir === 'an' ? AN : AV).filter(function (n) { return n.toLocaleLowerCase('tr').indexOf(q) > -1; }); return L.length ? L.map(function (n) { return '<button data-a="dist" data-v="' + n + '" class="' + (S.semt === n ? 'on' : '') + '">' + n + '</button>'; }).join('') : '<p>Sonuç yok</p>'; }
// Google adres önerisi (anahtar sunucuda; yoksa yerel semt listesi)
// Devir sebebi seçim paneli (alttan açılır)
var SEB = { mola: ['Mola / yemek', 'Yemek veya kısa mola ihtiyacı'], acil: ['Acil ihtiyaç', 'Tuvalet ya da beklenmedik acil bir durum'], yorgun: ['Yorgunluk', 'Güvenle sürmeye devam edemeyecek kadar yorgunsunuz'], ariza: ['Araç arızası', 'Araçta yola devam etmeyi engelleyen bir sorun'] };
var SEBI = { mola: '<path d="M5 10h11v4a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5v-4z"/><path d="M16 11h1.5a2.5 2.5 0 0 1 0 5H16"/><path d="M8 4c0 1.5 1 1.5 1 3M11.5 4c0 1.5 1 1.5 1 3"/>', acil: '<path d="M12 3 2.5 20h19L12 3z"/><path d="M12 10v4.5"/><circle cx="12" cy="17.3" r=".6" fill="currentColor"/>', yorgun: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>', ariza: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.2L3.5 17.3a1.8 1.8 0 0 0 2.5 2.5l5.8-5.8a4 4 0 0 0 5.2-5.4l-2.6 2.6-2.3-.4-.4-2.3 2.6-2.6z"/>', diger: '<circle cx="6" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="18" cy="12" r="1.3" fill="currentColor"/>' };
function sebIco(k) { return '<span class="sebi sebi-' + k + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + SEBI[k] + '</svg></span>'; }
function sebSheet() {
  if (!S.sebOpen) return '';
  return '<div class="bsh-bg" data-a="sebclose"></div><div class="bsh" role="dialog" aria-label="Devir sebebi"><i class="grab"></i><h2>Devir sebebi</h2><p class="bsh-s">Yalnızca kayıtta tutulur, ilanı alan taksici görmez.</p><div class="sebrows">' +
    Object.keys(SEB).map(function (k) { return '<button type="button" class="sebr' + (S.pnSeb === k ? ' sel' : '') + '" data-a="sebsel" data-v="' + k + '">' + sebIco(k) + '<span class="sebt"><b>' + SEB[k][0] + '</b><small>' + SEB[k][1] + '</small></span><i class="rad"></i></button>'; }).join('') +
    '</div><button type="button" class="btn ghost" data-a="sebclose">Vazgeç</button></div>';
}
function invQr() { setTimeout(function () { var el = document.getElementById('invqr'), c = S.inv && S.inv.codes[0]; if (!el || !c || !window.qrcode) return; try { var g = qrcode(0, 'M'); g.addData(location.origin + '/?davet=' + c.code); g.make(); el.innerHTML = g.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); } catch (e) { } }, 30); }
function gOn() { return !!(S.cfg && S.cfg.places); }
var acT = null;
function acTok() { if (!S.acTok) { var b = new Uint8Array(16); crypto.getRandomValues(b); S.acTok = Array.prototype.map.call(b, function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); } return S.acTok; }
function acHtml() { var L = S.acList || []; return L.map(function (x, i) { return '<button type="button" data-a="acpick" data-v="' + i + '"><b>' + esc(x.main) + '</b>' + (x.sub ? '<small>' + esc(x.sub) + '</small>' : '') + '</button>'; }).join(''); }
function acDraw() { var c = document.getElementById('acl'); if (c) c.innerHTML = acHtml(); }
function acQuery() { clearTimeout(acT); var q = (S.semtQ || '').trim(); if (q.length < 3 || S.acPicked === q) { S.acList = []; acDraw(); return; } acT = setTimeout(function () { api('POST', '/places/ac', { q: q, tok: acTok() }).then(function (j) { if ((S.semtQ || '').trim() !== q) return; S.acList = j.list || []; acDraw(); }); }, 350); }
function dlr() { var d = document.getElementById('dl'); if (d) d.innerHTML = dl(); }

// ---------- ekranlar ----------
function cmUnread(id) { return (S.cu && S.cu[id]) || 0; }
function msgBtn(id) { var n = cmUnread(id); return '<button class="btn ghost msgb" data-a="nav" data-v="msg:' + id + '">Mesaj' + (n ? ' <span class="badge">' + n + '</span>' : '') + '</button>'; }
function cmHtml() { var L = S.cm || []; return L.length ? L.map(function (m) { return '<div class="bub ' + (m.mine ? 'me' : '') + '">' + (m.voice ? vBub(m.voice) : esc(m.text)) + '<small>' + fmtD(m.ts) + '</small></div>'; }).join('') : '<p class="note">Henüz mesaj yok. Kısa bir mesaj yazın.</p>'; }
function cmDraw() { var c = document.getElementById('cm'); if (c) { c.innerHTML = cmHtml(); c.scrollTop = c.scrollHeight; } }
function cmCall() { var id = S.nav.slice(4); return (takenCalls().concat(S.pn.mine ? [S.pn.mine] : [])).filter(function (c) { return c.id === id; })[0]; }
function msgBtns(id, noBtn) { var L = (S.cfg && S.cfg.msgs) || []; return (noBtn ? '' : '<div class="chips wrap">' + L.map(function (t) { return '<button class="xs" data-a="pmsg" data-v="' + id + '|' + esc(t) + '">' + esc(t) + '</button>'; }).join('') + '</div>') + (S.pnMsg ? '<p class="note">' + esc(S.pnMsg) + '</p>' : ''); }
function brandP() { return '<span class="brandp">' + logo(26) + '<b>Taksi Transfer</b></span>'; }
function pHead() { var m = S.me; return '<div class="hd"><button class="who" data-a="nav" data-v="profil" aria-label="Profil"><span class="lg">' + logo(34) + '</span><span>' + esc(m.name) + '<small>' + esc(m.plaka || 'Katip') + '</small>' + (m.durak ? '<small>' + esc(m.durak) + '</small>' : '') + '</span></button>' + sosBtn() + '</div>'; }
function tabs(on) { var un = S.rooms.some(function (r) { return r.n > 0 && r.last > (S.rseen[r.id] || 0); }); return '<div class="tabs"><button data-a="nav" data-v="home" class="' + (on === 'pano' ? 'on' : '') + '">Devir</button><button data-a="nav" data-v="durak" class="' + (on === 'durak' ? 'on' : '') + '">Durak' + (dkHead() ? '<span class="dot"></span>' : '') + '</button><button data-a="nav" data-v="odalar" class="' + (on === 'odalar' ? 'on' : '') + '">Odalar' + (un ? '<span class="dot"></span>' : '') + '</button></div>'; }
function seen(id) { S.rseen[id] = Date.now(); try { localStorage.setItem('rseen', JSON.stringify(S.rseen)); } catch (e) { } }
function who(m) { return esc(m.name) + ' · ' + esc([m.plaka, m.durak].filter(Boolean).join(' · ') || 'üye'); }
function roomHtml() { var L = S.rm.msgs; return L.length ? L.map(function (m) { var me = S.me && m.uid === S.me.id; return '<div class="bub ' + (me ? 'me' : '') + '" data-mid="' + m.id + '"><b>' + who(m) + '</b>' + (m.voice ? vBub(m.voice) : esc(m.text)) + '<small>' + fmtD(m.ts) + '</small>' + (me ? '' : '<button class="rp" data-a="rrep" data-v="' + m.id + '">Bildir</button>') + '</div>'; }).join('') : '<p>Henüz mesaj yok. İlk mesajı siz yazın.</p>'; }
function spkHtml() { var v = S.rvoice; return v && Date.now() - v.ts < 120000 ? esc(v.from) + ' konuştu · <button class="tgl" style="display:inline" data-a="rvrep">Bildir</button>' : ''; }
function roomDraw() { var c = document.getElementById('rm'); if (c) { c.innerHTML = roomHtml(); c.scrollTop = c.scrollHeight; } }
function roomListHtml() {
  var q = (S.rq || '').trim().toLocaleLowerCase('tr'), L = S.rooms.filter(function (r) { return !q || r.name.toLocaleLowerCase('tr').indexOf(q) > -1; });
  if (!L.length) return '<p class="note">' + (q ? 'Bu isimde oda yok. Aşağıdan kurabilirsiniz.' : 'Oda yok.') + '</p>';
  return L.map(function (r) { if (!r.joined) return '<div class="rj"><span>' + esc(r.name) + '<small>' + (r.members || 0) + ' üye' + (r.def ? '' : ' · ' + roomLeft(r)) + '</small></span><button class="btn sm" data-a="rjoin" data-v="' + r.id + '">Katıl</button></div>'; var un = r.last > (S.rseen[r.id] || 0) && r.n > 0; return '<button data-a="nav" data-v="oda:' + r.id + '"><span>' + esc(r.name) + '</span>' + (un ? '<span class="dot" style="display:inline-block;width:9px;height:9px;border-radius:9px;background:var(--bad)"></span>' : '<small>' + (r.n ? r.n + ' mesaj' : 'boş') + (r.def ? '' : ' · ' + roomLeft(r)) + '</small>') + '</button>'; }).join('');
}
function vBub(u) { return '<audio class="vmsg" controls preload="none" src="' + esc(u) + '"></audio>'; }
function roomLeft(r) { var h = Math.ceil((r.act + 86400000 - Date.now()) / 3600000); return h > 0 ? h + ' sa sonra kapanır' : 'kapanıyor'; }
function roomsLoad() { return api('GET', '/rooms').then(function (j) { if (j.rooms) { S.rooms = j.rooms; draw(true); } }); }
var locT = null;
function locTick() { var m = S.pn.mine; if (!m || m.status !== 'claimed' || !navigator.geolocation) return; navigator.geolocation.getCurrentPosition(function (p) { api('POST', '/ilan/' + m.id + '/loc', { lat: p.coords.latitude, lng: p.coords.longitude }); }, function () { }, { enableHighAccuracy: true, timeout: 8000, maximumAge: 10000 }); }
function locSync() { var on = PANO() && S.pn.mine && S.pn.mine.status === 'claimed'; if (on && !locT) { locTick(); locT = setInterval(locTick, 20000); } else if (!on && locT) { clearInterval(locT); locT = null; } }
var PSEMT = AN.concat(AV);
function ago(ts) { var d = Math.max(0, Math.round((Date.now() - ts) / 60000)); return d < 1 ? 'şimdi' : d + ' dk önce'; }
function pinLink(p) { var g = 'https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=' + p.lat + ',' + p.lng, y = 'https://yandex.com.tr/maps/?rtext=~' + p.lat + '%2C' + p.lng + '&rtt=auto'; return '<details class="navd2"><summary class="act wide"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11l18-8-8 18-2-8-8-2z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>Yol tarifi al<i class="chev"></i></summary><div class="pmact"><a class="act" target="_blank" rel="noopener" href="' + g + '">Google Haritalar</a><a class="act yx" target="_blank" rel="noopener" href="' + y + '">Yandex</a></div></details>'; }
function ini(n) { return String(n || '?').split(' ').map(function (w) { return w.charAt(0); }).join('').slice(0, 2).toLocaleUpperCase('tr'); }
function pCard(o) { return '<div class="drv"><span class="av">' + esc(ini(o.name)) + '</span><div class="dinfo"><b>' + esc(o.name) + '</b>' + (o.durak ? '<small>' + esc(o.durak) + '</small>' : '') + vfTag(o) + '</div>' + (o.plaka ? '<span class="plate"><i>TR</i>' + esc(o.plaka) + '</span>' : '') + '</div>'; }
function ycard(o) { return '<div class="ycard" role="dialog" aria-label="Yolcu bilgi kartı"><div class="ycin"><small>Sizi alacak taksi</small><span class="plate big"><i>TR</i>' + esc(o.plaka || '') + '</span><b>' + esc(o.name || '') + '</b>' + (o.ok ? '<p class="vf ok">✓ Plakası doğrulandı</p>' : '') + '<ul><li>Yolculuğunuza bu taksiyle devam edeceksiniz.</li><li>Taksimetre bu taksiye bindiğinizde açılır. Fazladan bir ücret ödemezsiniz.</li><li>Devri kabul etmek zorunda değilsiniz.</li><li>Şikâyet ve öneri: ALO 153</li></ul><button class="btn" data-a="ycard">Kapat</button></div></div>'; }
function vfTag(o) { return o.plaka ? (o.ok ? '<small class="vf ok">✓ Plaka doğrulandı</small>' : '<small class="vf">Plaka doğrulanmadı</small>') : ''; }
function callActs(phone, id) { var n = cmUnread(id); return '<div class="pmact"><a class="act" href="tel:0' + esc(phone) + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 3.5h2.6l1.4 4-2 1.3a11 11 0 0 0 6.6 6.6l1.3-2 4 1.4v2.6a1.6 1.6 0 0 1-1.7 1.6A16 16 0 0 1 5 5.2a1.6 1.6 0 0 1 1.6-1.7z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>Ara</a><button class="act" data-a="nav" data-v="msg:' + id + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5h16v10H9l-5 4v-14z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>Mesaj' + (n ? '<span class="badge">' + n + '</span>' : '') + '</button></div>'; }
function panoLoad() { return api('GET', '/ilan').then(function (j) { if (!j.error) { S.pn = { list: j.list || [], mine: j.mine || null, ttl: j.ttl }; var t0 = Date.now(); S.pn.list.forEach(function (c) { c._exp = t0 + (c.left || 0); }); if (S.pn.mine && S.pn.mine.status === 'open') S.pn.mine._exp = t0 + (S.pn.mine.left || 0); if (!S.pn.mine && S.nav === 'ver' && false) S.nav = 'home'; } draw(true); }); }
var SC = {
  pano: function () {
    var inf = S.pnInf || localStorage.getItem('pnInf') === '1';
 return '<div class="hcard"><div class="onl"><span><i class="dotg"></i> Çevrimiçisiniz</span><button class="xs" data-a="avail">Çevrimdışı ol</button></div>' +
      '<label class="lbl" for="semtq">Yolcunun gideceği semt (isteğe bağlı)</label><input id="semtq" class="fld" data-k="semtQ" ' + (gOn() ? '' : 'list="semtl" ') + 'placeholder="Örn. Kadıköy, Acıbadem" value="' + esc(S.semtQ) + '" autocomplete="off" aria-label="Semt veya yer ara" maxlength="60">' + (gOn() ? '<div class="acl" id="acl">' + acHtml() + '</div>' : '<datalist id="semtl">' + (S.dir === 'an' ? AN : AV).map(function (n) { return '<option value="' + n + '">'; }).join('') + '</datalist>') +
      (S.me && S.me.plaka ? '<span class="lbl">Devir sebebi</span><button type="button" class="sebf' + (S.pnSeb ? ' sel' : '') + '" data-a="sebopen" aria-haspopup="dialog">' + (S.pnSeb ? sebIco(S.pnSeb) + '<span>' + SEB[S.pnSeb][0] + '</span>' : '<span class="ph">Sebep seçin</span>') + '<i class="chev"></i></button>' : '') +
      (inf ? '' : '<div class="row"><button class="tgl" data-a="pinf">' + (S.pnInf ? '☑' : '☐') + '  Yolcu rızası var</button></div>') + E() +
      '<button class="btn" data-a="ilanver">Devir ilanı ver</button></div>' + tabs('pano') + sebSheet();
  },
  offline: function () { return '<div class="hcard offl"><h1 class="offt"><i class="dotr"></i> Çevrimdışısınız</h1><p class="offs">Başlamaya hazır mısınız?</p><p class="note" style="margin:0">Çevrimdışıyken devir ilanı almazsınız ve konumunuz kullanılmaz.</p><button class="btn go" data-a="avail">Çevrimiçi Ol</button></div>' + tabs('pano'); },
  incoming: function () {
    var L = openCalls(), i = L[0], F = !!(S.cfg && S.cfg.first), left = Math.max(0, ((i._exp || Date.now()) - Date.now()) / 1000), C = 2 * Math.PI * 22;
    if (L.length > 1) {
      // Birden fazla ilan: taksici istediğini seçer. En yakın en üstte.
      L = L.slice().sort(function (x, y) { return (x.km == null ? 99 : x.km) - (y.km == null ? 99 : y.km); });
      return '<div class="hcard pm"><div class="pmh"><span class="newp"><i></i>' + L.length + ' yeni devir ilanı</span><small class="mut">En yakın en üstte</small></div><div class="ilrs">' +
        L.map(function (c) { var s = Math.max(0, ((c._exp || Date.now()) - Date.now()) / 1000); return '<div class="ilr"><div class="ilri"><span class="ilrd">' + 'Devir' + (c.km != null ? '<em>≈ ' + String(c.km).replace('.', ',') + ' km</em>' : '') + '</span><b>' + (c.semt ? esc(c.semt) : '<span class="mut">Semt yazılmadı</span>') + '</b><small>' + esc(c.by.name) + (c.by.plaka ? ' · ' + esc(c.by.plaka) : '') + '</small></div><div class="ilra"><span class="ilrt" id="ct-' + c.id + '">' + Math.ceil(s) + ' sn</span><button class="btn okb sm" data-a="claim" data-v="' + c.id + '">' + (F ? 'Kabul Et' : 'İlgilen') + '</button></div><i class="ilrb"><i id="cb-' + c.id + '" style="width:' + Math.round(100 * s / 20) + '%"></i></i></div>'; }).join('') +
        '</div>' + E() + '<button class="pmx gray" data-a="gecall">Hepsini geç</button></div>';
    }
    return '<div class="hcard pm"><div class="pmh"><span class="newp"><i></i>' + (L.length > 1 ? L.length + ' yeni devir ilanı' : 'Yeni devir ilanı') + '</span><span class="cdring" aria-label="Kalan süre"><svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="22" class="bg"/><circle cx="26" cy="26" r="22" class="fg" id="cdr" style="stroke-dasharray:' + C.toFixed(1) + ';stroke-dashoffset:' + (C * (1 - left / 20)).toFixed(1) + '"/></svg><b id="cdt">' + Math.ceil(left) + '</b></span></div>' +
      '<div class="incm">' + '<div class="semt2">' + (i.semt ? esc(i.semt) : '<span class="mut">Semt yazılmadı</span>') + '</div>' + (i.km != null ? '<span class="pmtag"><svg viewBox="0 0 24 24" aria-hidden="true" style="width:13px;height:13px"><path d="M12 21s-6.5-6.1-6.5-11a6.5 6.5 0 0 1 13 0C18.5 14.9 12 21 12 21z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="10" r="2.2" fill="currentColor"/></svg>≈ ' + String(i.km).replace('.', ',') + ' km uzakta</span>' : '') + '</div>' +
      pCard(i.by) + '<p class="pmnote">Araç dururken kabul edin. Yolcunun rızası alınmadan devralmayın.</p>' + E() +
      '<button class="btn okb big" data-a="claim" data-v="' + i.id + '">' + (F ? 'Kabul Et' : 'İlgileniyorum, ara') + '</button><button class="pmx gray" data-a="gec" data-v="' + i.id + '">Geç</button></div>';
  },
  cmsg: function () {
    var c = cmCall() || {}, o = c.other || (c.ilgi && c.ilgi[0]) || { name: 'Mesajlar' }, taker = !!c.other, L = (S.cfg && S.cfg.msgs) || [];
    return '<div class="row"><h2 style="margin:0">' + esc(o.name) + '</h2><button class="xs" data-a="nav" data-v="home">Geri</button></div><div class="rm" id="cm">' + cmHtml() + '</div>' + pttHtml() + (taker && L.length ? '<div class="chips wrap">' + L.map(function (t) { return '<button class="xs" data-a="cmq" data-v="' + esc(t) + '">' + esc(t) + '</button>'; }).join('') + '</div>' : '') + '<div class="sendrow"><input data-k="cmText" placeholder="Mesaj yazın" maxlength="200" value="' + esc(S.cmText || '') + '" aria-label="Mesaj" id="cmt"><button class="btn" data-a="cmsend">Gönder</button></div>' + E();
  },
  taken: function () {
    var i = takenCalls()[0], o = i.other;
    return '<div class="hcard pm"><div class="pmh"><span class="okc" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6 12.5l4 4 8-9" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></span><div class="pmt"><h2>İlanı aldınız</h2><small>Yolcuyu devralmak için ilan verene gidin</small></div></div>' +
      '<div class="pmr">' + (i.semt ? '<span class="pmtag">' + esc(i.semt) + '</span>' : '') + '</div>' +
      pCard({ name: o.name, plaka: o.plaka, durak: (i.by && i.by.durak) || '' }) + callActs(o.phone, i.id) + (i.pin ? pinLink(i.pin) : '') +
      '<p class="pmnote">Yolcu aracınıza binince “Yolcuyu aldım”a basın. Taksimetreyi açmayı unutmayın.</p>' + E() +
      (S.cfmGec === i.id ? '<div class="cfm"><h2>Yolcuyu aldınız mı?</h2><p>Onaylarsanız bu ilan ekranı kapanır.</p><button class="btn okb" data-a="gec" data-v="' + i.id + '">Evet, aldım</button><button class="btn ghost" data-a="gecno">Vazgeç</button></div>' : '<button class="btn okb" data-a="gecask" data-v="' + i.id + '">Yolcuyu aldım</button>') + '</div>';
  },
  rooms: function () {
    return pHead() + '<h2 style="margin:0">Odalar</h2><input data-k="rq" type="search" placeholder="Oda ara" value="' + esc(S.rq || '') + '" aria-label="Oda ara" id="rq"><div class="rlist" id="rlist">' + roomListHtml() + '</div><div class="box"><b>Yeni oda kur</b><p class="note" style="margin:0">Herkes oda kurabilir. 24 saat mesaj yazılmayan oda kendiliğinden silinir. Kalıcı oda için yönetime yazın.</p><div class="sendrow"><input data-k="newRoom" placeholder="Oda adı (örn. Sultanahmet)" maxlength="30" value="' + esc(S.newRoom) + '" aria-label="Oda adı"><button class="btn" data-a="mkroom">Kur</button></div></div>' + E() + tabs('odalar');
  },
  room: function () {
    var id = S.nav.slice(4), r = S.rooms.filter(function (x) { return x.id === id; })[0] || { name: 'Oda' };
    return '<div class="row"><h2 style="margin:0">' + esc(r.name) + '</h2><span><button class="xs" data-a="rleave" data-v="' + id + '">Ayrıl</button> <button class="xs" data-a="nav" data-v="odalar">Geri</button></span></div><div class="rm" id="rm">' + roomHtml() + '</div><div id="spk" class="note">' + spkHtml() + '</div><button class="btn ptt" id="ptt" data-ptt="1">Basılı tut ve konuş</button><div class="sendrow"><input data-k="say" placeholder="Yazı yazın" maxlength="280" value="' + esc(S.say) + '" aria-label="Mesaj" id="say"><button class="btn" data-a="rsend">Gönder</button></div>' + E();
  },
  pver: function () {
    return '<div class="row"><b style="font-size:22px">Devir ilanı ver</b><button class="xs" data-a="nav" data-v="home">Geri</button></div><p>Yolcu bilgisi yazmayın. Yalnızca yön ve semt. İlan 20 sn açık kalır.</p><div class="seg"><button data-a="dir" data-v="an" class="' + (S.dir === 'an' ? 'on' : '') + '">Anadolu’ya</button><button data-a="dir" data-v="av" class="' + (S.dir === 'av' ? 'on' : '') + '">Avrupa’ya</button></div>' +
      '<div class="chips wrap" id="dl">' + (S.dir === 'an' ? AN : AV).map(function (n) { return '<button data-a="dist" data-v="' + n + '" class="' + (S.semt === n ? 'on' : '') + '">' + n + '</button>'; }).join('') + '</div>' +
      '<button class="btn ghost" style="text-align:left" data-a="pin">' + (S.pnPin ? '☑' : '☐') + '  Konumumu ekle (isteğe bağlı)</button><p class="note">Konum yalnızca ilanı alan taksiciye gösterilir, ilan kapanınca silinir.</p><button class="btn ghost" style="text-align:left" data-a="pinf">' + (S.pnInf ? '☑' : '☐') + '  Yolcuyu bilgilendirdim, rızası var</button>' + E() +
      '<button class="btn" data-a="ilanver">Devir ilanı ver</button>';
  },
  pmine: function () {
    var i = S.pn.mine, g = i.ilgi || [], claimed = i.status === 'claimed' && g.length;
    var route = '<div class="pmr">' +
      (i.semt ? '<span class="pmtag">' + esc(i.semt) + '</span>' : '') + (i.sebep && SEB[i.sebep] ? '<span class="pmtag pmseb">' + sebIco(i.sebep) + SEB[i.sebep][0] + '</span>' : '') + '</div>';
    if (!claimed) return '<div class="hcard pm"><div class="pmh"><span class="radar" aria-hidden="true"><i></i><i></i><b></b></span><div class="pmt"><h2>Taksi aranıyor</h2><small>İlanınız yakındaki taksilere iletiliyor</small></div><span class="pmc" id="mcdt">' + Math.max(0, Math.ceil(((i._exp || Date.now()) - Date.now()) / 1000)) + ' sn</span></div>' +
      '<div class="pmbar"><i id="mcdb"></i></div><div class="pmwv" id="mwv">' + ['1 km', '2 km', '3 km', '4 km', '5 km'].map(function (t, k) { return '<span data-w="' + k + '">' + t + '</span>'; }).join('') + '</div>' +
      route + E() + '<button class="pmx" data-a="ilanclose">İlanı iptal et</button></div>';
    var n = cmUnread(i.id);
    return '<div class="hcard pm"><div class="pmh"><span class="okc" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6 12.5l4 4 8-9" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></span><div class="pmt"><h2>İlanınız alındı</h2><small>Taksi size doğru geliyor</small></div></div>' +
      g.map(function (o) { var ini = String(o.name || '?').split(' ').map(function (w) { return w.charAt(0); }).join('').slice(0, 2).toLocaleUpperCase('tr'); return '<div class="drv"><span class="av">' + esc(ini) + '</span><div class="dinfo"><b>' + esc(o.name) + '</b>' + (o.durak ? '<small>' + esc(o.durak) + '</small>' : '') + vfTag(o) + '</div>' + (o.plaka ? '<span class="plate"><i>TR</i>' + esc(o.plaka) + '</span>' : '') + '</div>' +
        (S.ycard ? ycard(o) : '') + '<div class="pmact"><a class="act" href="tel:0' + esc(o.phone) + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 3.5h2.6l1.4 4-2 1.3a11 11 0 0 0 6.6 6.6l1.3-2 4 1.4v2.6a1.6 1.6 0 0 1-1.7 1.6A16 16 0 0 1 5 5.2a1.6 1.6 0 0 1 1.6-1.7z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>Ara</a>' +
        '<button class="act" data-a="nav" data-v="msg:' + i.id + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5h16v10H9l-5 4v-14z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>Mesaj' + (n ? '<span class="badge">' + n + '</span>' : '') + '</button></div>'; }).join('') +
      route + '<button class="ycb" data-a="ycard">Yolcuya göster</button><p class="pmnote">Yolcuya devrin sebebini söyleyin ve rızasını alın. Yolcuyu güvenli bir yerde bekletin, taksi gelip yolcu binince “Devrettim”e basın.</p>' + E() +
      (S.cfmDev ? '<div class="cfm"><h2>Yolcuyu devrettiniz mi?</h2><p>Onaylarsanız bu ilan kapanır.</p><button class="btn okb" data-a="ilanclose">Evet, devrettim</button><button class="btn ghost" data-a="devno">Vazgeç</button></div>' : '<button class="btn" data-a="devask">Devrettim</button>') + '</div>';
  },
  login: function () { return '<h1 style="font-size:23px">' + esc((S.cfg && S.cfg.slogan) || (PANO() ? 'Meslektaşlar arası devir panosu.' : 'Köprüde zaman kaybetme, yolcuyu devret.')) + '</h1><input data-k="phone" inputmode="tel" placeholder="Telefon numaranız (05xx xxx xx xx)" value="' + esc(S.phone) + '" autocomplete="tel" aria-label="Telefon">' + (PANO() ? '<input data-k="pin" type="password" maxlength="64" placeholder="Şifre" value="' + esc(S.pin) + '" autocomplete="current-password" aria-label="Şifre">' : '') + E() + '<button class="btn" data-a="login">Giriş Yap</button><div class="row2"><button class="btn ghost sm" data-a="auth" data-v="kayit">Yeni kayıt</button>' + (PANO() ? '<button class="btn ghost sm" data-a="auth" data-v="unuttum">Şifremi unuttum</button>' : '<button class="btn ghost sm" data-a="auth" data-v="kat">Katip girişi</button>') + '</div>' + (S.cfg.wa ? '<a class="note" style="text-decoration:underline;color:var(--mut)" href="https://wa.me/' + S.cfg.wa + '" target="_blank" rel="noopener">Giriş sorunu mu var? WhatsApp’tan yazın</a>' : '') + (S.cfg.tel ? '<a class="note" style="text-decoration:underline;color:var(--mut)" href="tel:' + S.cfg.tel.replace(/\s/g, '') + '">Destek hattı: ' + esc(S.cfg.tel) + '</a>' : '') + mailLink() + iosHint() + '<div class="chips wrap" style="justify-content:center"><button class="xs" data-a="legal" data-v="gizlilik">Gizlilik</button><button class="xs" data-a="legal" data-v="aydinlatma">Aydınlatma Metni</button><button class="xs" data-a="legal" data-v="kullanim">Koşullar</button></div>'; },
  otp: function () { return '<h1 style="font-size:23px">SMS kodunu girin</h1><p>0' + esc(String(S.phone).replace(/\D/g, '').replace(/^0|^90/, '')) + ' numarasına 6 haneli kod gönderdik.</p><input data-k="otpCode" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="6 haneli kod" value="' + esc(S.otpCode) + '" aria-label="SMS kodu" style="letter-spacing:6px;text-align:center;font-size:22px">' + E() + '<button class="btn" data-a="otpgo">Doğrula</button><button class="btn ghost" data-a="otpagain">Kodu tekrar gönder</button><button class="btn ghost" data-a="otpback">Geri</button><p class="note">Kod gelmedi mi? 1 dakika bekleyip tekrar isteyin' + (S.cfg.tel ? ' ya da ' + esc(S.cfg.tel) + ' numarasını arayın' : '') + '.</p>'; },
  kat: function () { return '<h1>Katip girişi</h1><p>Katip hesabını yönetici açar. Size verilen davet kodunu girin.</p><input data-k="phone" inputmode="tel" placeholder="Telefon" value="' + esc(S.phone) + '" aria-label="Telefon"><input data-k="code" placeholder="Davet kodu" value="' + esc(S.code) + '" style="text-transform:uppercase" autocapitalize="characters" aria-label="Davet kodu">' + E() + '<button class="btn" data-a="katlogin">Giriş Yap</button><button class="btn ghost" data-a="auth" data-v="login">Geri</button>'; },
  unuttum: function () { return '<h1>Şifremi unuttum</h1><p>Telefon numaranızı yazın, doğrulama kodunu nasıl alacağınızı seçin.</p><input data-k="phone" inputmode="tel" placeholder="Telefon (05xx)" value="' + esc(S.phone) + '" autocomplete="tel" aria-label="Telefon">' + E() + '<button class="btn" data-a="pwsend" data-v="sms">SMS ile kod gönder</button><button class="btn ghost" data-a="pwsend" data-v="email">E-posta ile kod gönder</button><p class="note">E-posta yalnızca kayıtta e-posta yazdıysanız gelir.</p><button class="btn ghost" data-a="otpback">Geri</button>'; },
  sifirla: function () { return '<h1>Yeni şifre</h1><p>' + (S.pwVia === 'email' ? 'E-postanıza' : 'Telefonunuza') + ' gelen 6 haneli kodu ve yeni şifrenizi yazın. Kod 10 dakika geçerlidir.</p><input data-k="code" inputmode="numeric" maxlength="6" placeholder="6 haneli kod" value="' + esc(S.code) + '" autocomplete="one-time-code" aria-label="Kod"><input data-k="pin" type="password" maxlength="64" placeholder="Yeni şifre" value="' + esc(S.pin) + '" autocomplete="new-password" aria-label="Yeni şifre"><p class="note" style="margin:-4px 0 0">En az 8 karakter: küçük harf, büyük harf, rakam ve noktalama (. , ! ? - _) olmalı.</p>' + E() + '<button class="btn" data-a="pwdone">Şifreyi değiştir</button><button class="btn ghost" data-a="otpback">Vazgeç</button>'; },
  kayit: function () { return '<h1>Yeni kayıt</h1><p>' + (PANO() ? 'İlanı üstlenen taksici adınızı, plakanızı (katipseniz durak veya semt adınızı) ve telefonunuzu görür.' : 'Eşleşmede karşı taraf adınızı, plakanızı ve durağınızı görür.') + '</p><input data-k="name" placeholder="Ad Soyad" value="' + esc(S.name) + '" autocomplete="name" aria-label="Ad soyad"><input data-k="phone" inputmode="tel" placeholder="Telefon (05xx)" value="' + esc(S.phone) + '" aria-label="Telefon">' + (PANO() ? '<span class="lbl">Uygulamayı nasıl kullanacaksınız?</span><div class="seg rolseg"><button data-a="rol" data-v="t" class="' + (S.rol !== 'k' ? 'on' : '') + '">Taksiciyim</button><button data-a="rol" data-v="k" class="' + (S.rol === 'k' ? 'on' : '') + '">Katibim</button></div>' : '') +
      (PANO() && S.cfg && S.cfg.invite ? '<input data-k="davet" placeholder="Davet kodu (örn. K7P 2QX)" value="' + esc(S.davet || '') + '" style="text-transform:uppercase" autocapitalize="characters" aria-label="Davet kodu"><p class="note" style="margin:-4px 0 0">Üyelik davetle olur. Kodu sizi davet eden üyeden alın.</p>' : '') +
      (PANO() && S.rol === 'k' ? '<input data-k="durak" placeholder="Durak veya semt adı (örn. Sultanahmet)" value="' + esc(S.durak) + '" aria-label="Durak veya semt adı"><p class="note" style="margin:-4px 0 0">Katiplerin plakası olmaz. Uygulamada adınızın yanında bu durak veya semt adı görünür.</p>'
        : '<input data-k="plaka" placeholder="Taksi plakası (34 T 1234)" value="' + esc(S.plaka) + '" style="text-transform:uppercase" autocapitalize="characters" aria-label="Plaka"><input data-k="durak" placeholder="' + (PANO() ? 'Durak adı (isteğe bağlı)' : 'Durak adı (varsa)') + '" value="' + esc(S.durak) + '" aria-label="Durak">') + (PANO() ? '' : '<div class="chips">' + DURAK.map(function (d) { return '<button data-a="durak" data-v="' + d + '" class="' + (S.durak === d ? 'on' : '') + '">' + d + '</button>'; }).join('') + '</div>') + (PANO() ? '<input data-k="email" type="email" placeholder="E-posta (isteğe bağlı)" value="' + esc(S.email) + '" autocomplete="email" aria-label="E-posta"><input data-k="pin" type="password" maxlength="64" placeholder="Şifre seçin (en az 8: Aa 1 !)" value="' + esc(S.pin) + '" autocomplete="new-password" aria-label="Şifre"><p class="note" style="margin:-4px 0 0">En az 8 karakter: küçük harf, büyük harf, rakam ve noktalama (. , ! ? - _) olmalı.</p>' : '') + consentBoxes() + E() + '<button class="btn" data-a="register">Üye ol</button><button class="btn ghost" data-a="auth" data-v="login">Geri</button>'; },
  belge: function () { return '<h1>Belgeniz</h1><p>İki belgeyi de yükleyin. Yönetici kontrol edip onaylayınca çağrı alabilirsiniz. Belge üzerindeki TC kimlik numarası ve ev adresi gerekmiyorsa kapatabilirsiniz.</p><div class="box"><b>1. Şoför kartı</b><label class="upl"><input type="file" accept="image/*,application/pdf" data-file="card"><span>' + (S.me.card ? '✓ Yüklendi (değiştirmek için dokunun)' : 'Fotoğraf çek veya dosya seç') + '</span></label></div><div class="box"><b>2. Taksi ruhsatı</b><label class="upl"><input type="file" accept="image/*,application/pdf" data-file="lic"><span>' + (S.me.lic ? '✓ Yüklendi (değiştirmek için dokunun)' : 'Fotoğraf çek veya dosya seç') + '</span></label></div>' + E() + '<button class="btn ghost" data-a="logout">Çıkış</button>'; },
  bekle: function () { var m = S.me; return '<h1>' + (m.status === 'rejected' ? 'Başvuru onaylanmadı' : m.status === 'suspended' ? 'Hesap askıda' : 'Başvurunuz alındı') + '</h1><p>' + (m.status === 'pending' ? (PANO() ? 'Yönetici plakanızı ve bilgilerinizi inceliyor.' : 'Yönetici belgenizi inceliyor.') + ' Onaylanınca bu ekran kendiliğinden açılır.' : 'Yönetici ile görüşün.') + '</p><div class="box"><div class="row"><p>Ad soyad</p><b>' + esc(m.name) + '</b></div><div class="row"><p>Plaka</p><b>' + esc(m.plaka) + '</b></div></div><button class="btn" data-a="refresh">Durumu yenile</button><button class="btn ghost" data-a="logout">Çıkış</button>'; },
  home: function () {
    var m = S.me, tk = m.role === 'T';
    return '<h2>' + (tk ? 'İyi çalışmalar' : 'Yolcu pasla') + '</h2><button class="where" data-a="nav" data-v="pick"><i></i>Yolcu nereye?</button><div class="chips">' + ['Kadıköy', 'Üsküdar', 'Ataşehir', 'Maltepe', 'Beşiktaş', 'Şişli'].map(function (n) { return '<button data-a="quick" data-v="' + n + '">' + n + '</button>'; }).join('') + '</div>' +
      '<button class="xs" data-a="nav" data-v="destek" style="align-self:flex-start">Yönetime yaz' + (S.supUnread ? '<span class="badge">' + S.supUnread + '</span>' : '') + '</button>' + (tk ? '<div class="box"><b>' + (m.avail ? 'Müsaitsiniz' : 'Dolu görünüyorsunuz') + '</b><p>' + (m.avail ? 'Yakınınızdaki transfer çağrıları size gelir. Uygulama açık kalmalı.' : 'Çağrı gelmez. Müsait olunca düğmeyi açın.') + '</p></div>' : '<p>Ücret elden: sabit ' + 100 + ' ₺. Uygulama para almaz.</p>') + geoNote();
  },
  pick: function () {
    var tk = S.me.role === 'T';
    return '<div class="row"><b style="font-size:22px">Yolcu nereye?</b><button class="xs" data-a="nav" data-v="home">Geri</button></div><div class="seg"><button data-a="dir" data-v="an" class="' + (S.dir === 'an' ? 'on' : '') + '">Anadolu’ya</button><button data-a="dir" data-v="av" class="' + (S.dir === 'av' ? 'on' : '') + '">Avrupa’ya</button></div><input data-k="q" placeholder="Semt ara" value="' + esc(S.q) + '" autocomplete="off" aria-label="Semt ara"><div class="grid" id="dl">' + dl() + '</div>' +
      (tk ? '<button class="btn ghost" style="text-align:left" data-a="infm">' + (S.inf ? '☑' : '☐') + '  Yolcuyu bilgilendirdim</button>' : '') + geoNote() + E() + '<button class="btn" data-a="start">' + (S.semt ? S.semt + ' için Transfer Başlat' : 'Transfer Başlat') + '</button>';
  },
  search: function () { var t = S.tr; return '<h2>Taksici aranıyor</h2><p>' + esc(t.semt) + ' yönüne gidecek yakındaki ' + t.nCalls + ' müsait taksiciye çağrı gitti.</p><div class="bar"><i id="pb" style="width:100%;transition:none"></i></div><button class="btn ghost" data-a="cancel">İptal</button>'; },
  nomatch: function () { return '<h2>Uygun taksi bulunamadı</h2><p>Yakında çağrıyı kabul eden olmadı. Yolcuya durumu söyleyin, isterseniz alanı genişletip tekrar deneyin.</p>' + E() + '<button class="btn" data-a="widen">Alanı genişlet ve tekrar gönder</button><button class="btn ghost" data-a="close">Vazgeç</button>'; },
  match: function () { // A: taksici kabul etti
    var t = S.tr, o = t.other || {}, k = t.katip;
    return '<div class="row"><h2>Taksici kabul etti</h2><b>' + (t.eta ? '~' + t.eta + ' dk' : '') + '</b></div>' + plate(o.plaka) + '<div class="row"><b>' + esc(o.name) + '</b><span class="pill">★ ' + (o.rating || 'yeni') + '</span></div><p>' + (o.durak ? esc(o.durak) + ' · ' : '') + esc(t.semt) + ' yönü. ' + (k ? 'Ücreti taksici geldiğinde elden alın: ' + (t.fee || 100) + ' ₺.' : 'Yolcuya taksicinin geldiğini söyleyin.') + '</p>' + msgs(['Neredesin?', 'Buradayım']) + contact(o) + pttHtml() + '<button class="btn ghost" data-a="resend">Gelmedi, yeniden gönder</button><button class="btn ghost" data-a="cancel">İptal et</button><button class="btn" data-a="handed">' + (k ? 'Taksi geldi, ücret alındı (' + (t.fee || 100) + ' ₺)' : 'Yolcu bindi, devrettim') + '</button>';
  },
  done: function () { // A: devir bitti
    var t = S.tr, k = t.katip, o = t.other || {};
    return '<h1>' + (k ? 'Kayıt tamam' : 'Yolcu devredildi') + '</h1>' + (o.name ? '<p>Puanlayın: ' + esc(o.name) + '</p>' + stars(t.rated ? (S.rated || 5) : 0) : '') + '<p class="note">Pilotta taksiciler arası ücret yok.</p><button class="btn" data-a="close">Ana ekrana dön</button>';
  },
  toA: function () { // B: yolcuya git
    var t = S.tr, o = t.other || {};
    return '<div class="row"><h2>Yolcuya gidin</h2><b>' + (t.eta ? '~' + t.eta + ' dk' : '') + '</b></div>' + plate(o.plaka) + '<div class="row"><b>' + esc(o.name) + '</b><span class="pill">' + esc(o.durak || 'Durak yok') + '</span></div><p>Navigasyonu açıp yolcunun konumuna gidin.</p>' + navLinks(t.aPos && t.aPos.lat, t.aPos && t.aPos.lng) + msgs(['Geliyorum', 'Vardım', 'Trafik var, biraz gecikirim']) + contact(o) + pttHtml() + '<button class="btn" data-a="arrived">Vardım, yolcu bindi</button><button class="btn ghost" data-a="giveup">Vazgeç (puan düşmez)</button>';
  },
  pickup: function () { return '<h1>Tam adresi girin</h1><p>Yolcuya adresi sorun. Adres girilmeden yolculuk başlamaz.</p><input data-k="adres" placeholder="Mahalle, sokak, bina no, ilçe" value="' + esc(S.adres) + '" aria-label="Tam adres">' + E() + '<button class="btn" data-a="begin">Yolculuğu Başlat</button>'; },
  ride: function () { var t = S.tr; return '<h2>Yolculuk sürüyor</h2><p>Durumunuz otomatik “Dolu”.</p><div class="row"><p>Mesafe (GPS)</p><b><span id="km">' + S.km.toFixed(1) + '</span> km</b></div><div class="row"><p>Süre</p><b><span id="dk">0</span> dk</b></div><p>' + esc(t.adres) + '</p><div class="chips wrap"><a class="xs" style="text-decoration:none" href="https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(t.adres) + '&travelmode=driving" target="_blank" rel="noopener">Google Haritalar</a><a class="xs" style="text-decoration:none" href="https://yandex.com/maps/?text=' + encodeURIComponent(t.adres) + '" target="_blank" rel="noopener">Yandex Haritalar</a></div><button class="btn" data-a="endride">Yolculuğu Bitir</button>'; },
  fare: function () { var t = S.tr; return '<h1>Taksimetre tutarı</h1><div class="row"><p>GPS: ' + t.km.toFixed(1) + ' km · ' + t.dk + ' dk</p><b>' + (t.lo ? t.lo + '–' + t.hi + ' ₺' : 'GPS yetersiz') + '</b></div><input data-k="tutar" type="number" inputmode="numeric" placeholder="Tutar (₺)" value="' + esc(S.tutar) + '" aria-label="Tutar">' + (S.warn ? '<div class="err">' + esc(S.warn) + '</div>' : '') + E() + '<button class="btn" data-a="fare">' + (S.warn ? 'Eminim, onayla' : 'Onayla ve Bitir') + '</button>'; },
  sum: function () { var t = S.tr, o = t.other || {}; return '<h1>Yolculuk tamam</h1><div class="row"><p>Tutar</p><b>' + t.tutar + ' ₺</b></div><div class="row"><p>Komisyon</p><b>0 ₺ (pilot)</b></div>' + (t.flag ? '<p class="err">Tutar beklenenin çok altında, incelemeye alındı.</p>' : t.lo ? '<p class="ok">Tutar GPS ile uyumlu.</p>' : '') + '<p>Puanlayın: ' + esc(o.name || '') + '</p>' + stars(t.rated ? (S.rated || 5) : 0) + '<button class="btn" data-a="close">Ana ekrana dön</button><button class="btn ghost" data-a="nav" data-v="sikayet">Sorun bildir</button>'; },
  call: function () { var c = S.call; return '<div class="row"><p>Yeni transfer çağrısı</p><span class="pill"><span id="cd">' + Math.ceil(c.ttl / 1000) + '</span> sn</span></div><div style="font-size:42px;font-weight:800;letter-spacing:-.02em;line-height:1.05">' + esc(c.semt) + '</div><p>' + (c.dir === 'an' ? 'Anadolu' : 'Avrupa') + ' yönü · yolcuya ' + c.dist + ' km (~' + c.eta + ' dk)</p><div class="box"><div class="row"><div><b>' + esc(c.a.name) + '</b><p>' + esc(c.a.durak || (c.a.role === 'K' ? 'Katip' : '')) + '</p></div>' + (c.a.plaka ? '<div class="plate" style="font-size:20px;padding:7px 10px">' + esc(c.a.plaka) + '</div>' : '<span class="pill">Katip</span>') + '</div></div><div class="bar"><i id="cb" style="width:100%"></i></div>' + E() + '<button class="btn" data-a="accept">Kabul Et</button><button class="btn ghost" data-a="decline">Geç</button>'; },
  davet: function () {
    var D = S.inv || { codes: [], invited: 0 }, c = D.codes[0];
    var link = c ? location.origin + '/?davet=' + c.code : '';
    return '<div class="row"><h2 style="margin:0">Davet et</h2><button class="xs" data-a="nav" data-v="profil">Geri</button></div>' +
      '<p class="note" style="margin:0">Taksi Transfer’e yalnızca davetle üye olunur. Tanıdığınız taksicilere ve katiplere kod verin. Kod 7 gün geçerli, tek kullanımlıktır. Belge veya kimlik istenmez.</p>' +
      (c ? '<div class="invc"><span class="lbl">Davet kodu</span><b class="invcode">' + esc(c.code.slice(0, 3) + ' ' + c.code.slice(3)) + '</b><div class="dkqr" id="invqr"></div><div class="pmact"><a class="act" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent('Taksi Transfer davetin: ' + link) + '">WhatsApp ile gönder</a><button class="act" data-a="invcopy">Bağlantıyı kopyala</button></div></div>' : '') +
      E() + '<button class="btn' + (c ? ' ghost' : '') + '" data-a="invnew">' + (c ? 'Yeni kod oluştur' : 'Davet kodu oluştur') + '</button>' +
      (D.codes.length > 1 ? '<p class="note">Açık kodlarınız: ' + D.codes.map(function (x) { return esc(x.code); }).join(', ') + '</p>' : '') +
      '<p class="note">Davet ettiğiniz üye: ' + D.invited + '</p>';
  },
  profil: function () {
    var m = S.me, tk = m.role === 'T';
    var h = (m.hist || []).map(function (x) { return '<div class="row"><p>' + fmtD(x.ts) + '</p><b style="font-size:16px">' + (x.t === 'B' ? 'Aldın: ' + esc(x.semt) + ' · ' + x.tutar + ' ₺' : (x.t === 'K' ? 'Pasladın: ' : 'Devrettin: ') + esc(x.semt)) + '</b></div>'; }).join('') || '<p>Henüz hareket yok.</p>';
    return '<div class="row"><div class="phead"><img class="plogo" src="/logo.svg" alt="Taksi Transfer"><div><b>' + esc(m.name) + '</b>' + (tk && m.plaka ? '<span>' + esc(m.plaka) + '</span>' : '<span>Katip</span>') + '<span>' + esc(m.durak || 'Durak yok') + '</span></div></div><button class="xs" data-a="nav" data-v="home">Kapat</button></div>' + (PANO() ? '' : '<span class="pill">★ ' + (m.rating || 'yeni') + '</span>') + (PANO() ? '' : '<div class="box"><div class="row"><b>' + m.badge + ' rozet</b><p>' + m.count + ' transfer</p></div><p>Puan sayısı: ' + m.ratingN + '</p></div><b>Son hareketler</b>' + h) + (PANO() ? '<button class="btn" data-a="nav" data-v="davet">Meslektaşını davet et</button>' : '') + (deferred ? '<button class="btn" data-a="install">Ana ekrana ekle</button>' : iosHint(true)) + '<button class="btn ghost" data-a="snd">İlan sesi: ' + (snd.on ? 'Açık' : 'Kapalı') + '</button><button class="btn ghost" data-a="nav" data-v="destek">Yönetime yaz' + (S.supUnread ? '<span class="badge">' + S.supUnread + '</span>' : '') + '</button><button class="btn ghost" data-a="nav" data-v="sikayet">Şikâyet bildir</button><button class="btn ghost" data-a="logout">Çıkış yap</button><button class="btn ghost" style="color:var(--bad)" data-a="nav" data-v="sil">Hesabımı sil</button><div class="legs"><button data-a="legal" data-v="aydinlatma">Aydınlatma Metni</button> · <button data-a="legal" data-v="kullanim">Kullanım Koşulları</button> · <button data-a="legal" data-v="gizlilik">Gizlilik</button> · <button data-a="legal" data-v="acik-riza">Açık Rıza Metni</button> · <button data-a="legal" data-v="kunye">Künye</button></div>';
  },
  legal: function () { var v = S.view; return '<div class="row"><h2>' + esc(v.title) + '</h2><button class="xs" data-a="legalback">Geri</button></div><div class="legal">' + v.html + '</div><button class="btn ghost" data-a="legalback">Kapat</button>'; },
  onay: function () { return '<h1 style="font-size:23px">Yasal metinler</h1><p>Devam etmeden önce metinleri okuyup işaretleyin.</p>' + consentBoxes() + E() + '<button class="btn" data-a="consent">Devam Et</button><button class="btn ghost" data-a="logout">Çıkış</button>'; },
  izin: function () { return '<h1 style="font-size:23px">İzinler</h1><div class="box"><b>Konum (zorunlu)</b><p>Yakınınızdaki taksicilere devir ilanı vermek ve almak için. Yalnızca uygulama açıkken alınır, geçmiş tutulmaz.</p></div><div class="box"><b>Mikrofon (isteğe bağlı)</b><p>Eşleşme sırasında bas-konuş için. Yalnızca düğmeye basılı tuttuğunuzda çalışır, ilk kullanımda sorulur.</p></div><p class="note">Sonraki ekranda telefonunuz konum izni isteyecek.</p><button class="btn" data-a="izin">Devam Et</button>'; },
  sos: function () { return '<div class="sosw"><span class="sosi" aria-hidden="true">!</span><h1>Acil durum</h1><p>Aşağıdaki düğme <b>112’yi arar</b> ve aynı anda yönetime adınız, plakanız ve konumunuzla haber verir.</p>' + E() + '<a class="btn sosbig" href="tel:112" data-a="sos112">112’yi ara</a>' + (S.sosSent ? '<p class="note">✓ Yönetime haber verildi.</p>' : '') + '<button class="btn ghost" data-a="sosback">Vazgeç</button><p class="note" style="font-size:12px">Uygulama acil servis yerine geçmez. Yanlışlıkla basmamak için bu sayfa açılır; düğmeye basmadıkça arama yapılmaz.</p></div>'; },
  sil: function () { return '<div class="row"><h2>Hesabı sil</h2><button class="xs" data-a="nav" data-v="profil">Geri</button></div><p>Hesabınız, belge görüntünüz, destek mesajlarınız ve konumunuz silinir. Transfer kayıtları anonim hale getirilir. Bu işlem geri alınamaz.</p>' + E() + '<button class="btn" style="background:var(--bad);color:#fff" data-a="delacc">Evet, hesabımı sil</button><button class="btn ghost" data-a="nav" data-v="profil">Vazgeç</button>'; },
  destek: function () { return '<div class="row"><h2>Yönetime yaz</h2><button class="xs" data-a="nav" data-v="home">Geri</button></div><div id="chat" class="chat">' + chatHtml() + '</div><input data-k="supText" placeholder="Mesajınız" value="' + esc(S.supText) + '" aria-label="Mesaj" maxlength="500">' + E() + '<button class="btn" data-a="sendsup">Gönder</button>' + (S.cfg.wa ? '<a class="btn ghost" style="text-decoration:none;text-align:center;display:block" href="https://wa.me/' + S.cfg.wa + '" target="_blank" rel="noopener">WhatsApp’tan yaz</a>' : '') + (S.cfg.mail ? '<a class="btn ghost" style="text-decoration:none;text-align:center;display:block" href="mailto:' + esc(S.cfg.mail) + '">E-posta ile yaz: ' + esc(S.cfg.mail) + '</a>' : '') + '<p class="note">Cevap gelince bu ekranda ve bildirimde görünür.</p>' + (S.cfg.tel ? '<a class="btn ghost" style="text-decoration:none;text-align:center;display:block" href="tel:' + S.cfg.tel.replace(/\s/g, '') + '">Destek hattını ara: ' + esc(S.cfg.tel) + '</a>' : ''); },
  sikayet: function () { var R = ['Taksici gelmedi', 'Yanlış adres', 'Tutar farklı', 'Kötü davranış', 'Uygulama hatası', 'Diğer']; return '<div class="row"><h2>Şikâyet veya destek</h2><button class="xs" data-a="nav" data-v="home">Geri</button></div><div class="chips wrap">' + R.map(function (r) { return '<button data-a="rsn" data-v="' + r + '" class="' + (S.rsn === r ? 'on' : '') + '">' + r + '</button>'; }).join('') + '</div><input data-k="note" placeholder="Kısaca anlatın (isteğe bağlı)" value="' + esc(S.note) + '" aria-label="Açıklama">' + E() + '<button class="btn" data-a="sendrep">Gönder</button><p class="note">Şikâyet yönetime iletilir.</p>'; }
};
function mailLink() { return S.cfg && S.cfg.mail ? '<a class="note" style="text-decoration:underline;color:var(--mut)" href="mailto:' + esc(S.cfg.mail) + '">Dilek, şikayet ve destek: ' + esc(S.cfg.mail) + '</a>' : ''; }
function lk(id, txt) { return '<span class="lnk" data-a="legal" data-v="' + id + '">' + txt + '</span>'; }
function chkRow(k, text) { return '<div class="chk' + (S[k] ? ' ok' : '') + '" role="checkbox" aria-checked="' + (S[k] ? 'true' : 'false') + '" data-a="tog" data-v="' + k + '"><b aria-hidden="true"></b><span>' + text + '</span></div>'; }
function consentBoxes() {
  return '<div class="cons">' + chkRow('ack', lk('aydinlatma', 'Aydınlatma Metni') + '’ni okudum.') + chkRow('terms', lk('kullanim', 'Kullanım Koşulları') + ' ve ' + lk('gizlilik', 'Gizlilik Politikası') + '’nı kabul ediyorum.') + (PANO() ? chkRow('loc', 'Konum için ' + lk('acik-riza', 'Açık Rıza') + ' veriyorum.') : '') + '</div>' + (PANO() ? '' : '<div class="cons">' + chkRow('mk', 'İsteğe bağlı: duyuru bildirimleri için ' + lk('acik-riza', 'Açık Rıza') + ' veriyorum.') + '</div>');
}
function chatHtml() { return S.sup.length ? S.sup.map(function (m) { return '<div class="bub ' + (m.f === 'u' ? 'me' : '') + '">' + esc(m.t) + '<small>' + fmtD(m.ts) + '</small></div>'; }).join('') : '<p>Henüz mesaj yok. Sorununuzu yazın, yönetici cevaplar.</p>'; }
function chatDraw() { var c = document.getElementById('chat'); if (c) { c.innerHTML = chatHtml(); c.scrollTop = c.scrollHeight; } }
var SIL = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=';
var voiceEl = new Audio(), vUnlocked = false, vHold = false, rec = null, vChunks = [], vStream = null;
voiceEl.setAttribute('playsinline', '');
function unlockVoice() { if (vUnlocked) return; vUnlocked = true; try { voiceEl.src = SIL; var p = voiceEl.play(); if (p && p.catch) p.catch(function () { vUnlocked = false; }); } catch (e) { vUnlocked = false; } }
function pttHtml() { return '<button class="btn ptt" id="ptt" data-ptt="1">Basılı tut ve konuş</button>'; }
function pttSet(on) { var b = document.getElementById('ptt'); if (!b) return; b.classList.toggle('live', on); b.textContent = on ? 'Konuşuyorsunuz… bırakınca gider' : 'Basılı tut ve konuş'; }
function voiceStart() {
  if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) || !window.MediaRecorder) { toast('Bu telefonda ses kaydı desteklenmiyor'); return; }
  if (rec) return; vHold = true; pttSet(true);
  navigator.mediaDevices.getUserMedia({ audio: true }).then(function (st) {
    if (!vHold) { st.getTracks().forEach(function (t) { t.stop(); }); pttSet(false); return; }
    vStream = st; var mt = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm'].filter(function (t) { return MediaRecorder.isTypeSupported(t); })[0];
    rec = mt ? new MediaRecorder(st, { mimeType: mt }) : new MediaRecorder(st); vChunks = [];
    rec.ondataavailable = function (e) { if (e.data && e.data.size) vChunks.push(e.data); };
    rec.onstop = voiceSend; rec.start(); vib(40); setTimeout(function () { if (rec && rec.state === 'recording') rec.stop(); }, 20000);
  }).catch(function () { vHold = false; pttSet(false); toast('Mikrofon izni gerekli. Tarayıcı ayarlarından izin verin.'); });
}
function voiceStop() { vHold = false; pttSet(false); if (rec && rec.state === 'recording') rec.stop(); }
function voiceSend() {
  var r = rec; rec = null; if (vStream) { vStream.getTracks().forEach(function (t) { t.stop(); }); vStream = null; }
  var blob = new Blob(vChunks, { type: r.mimeType || 'audio/webm' }); pttSet(false);
  var inRoom = PANO() && S.nav.indexOf('oda:') === 0, cid = PANO() && !inRoom ? ((S.pn.mine && S.pn.mine.status === 'claimed') ? S.pn.mine.id : (S.nav.indexOf('msg:') === 0 ? S.nav.slice(4) : (takenCalls()[0] || {}).id)) : null, inCall = !!cid;
  if (blob.size < 1500 || (!inRoom && !inCall && (!S.tr || S.tr.status !== 'matched'))) { if (blob.size < 1500) toast('Çok kısa, basılı tutup konuşun'); return; }
  fetch(inRoom ? '/api/room/' + S.nav.slice(4) + '/voice' : inCall ? '/api/ilan/' + cid + '/voice' : '/api/transfer/' + S.tr.id + '/voice', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': (blob.type || 'audio/webm').split(';')[0] }, body: blob }).then(function (x) { return x.json(); }).then(function (j) { if (j.error) { toast(j.error); return; } toast('Ses gitti'); if (j.voice && cid && S.nav === 'msg:' + cid) { S.cm = (S.cm || []).concat([{ mine: true, voice: j.voice, ts: j.ts }]); cmDraw(); } }).catch(function () { toast('Ses gönderilemedi'); });
}
function playVoice(d) {
  try {
    var bin = atob(d.b64), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    var url = URL.createObjectURL(new Blob([u], { type: d.mime })); toast(d.from + ' konuşuyor');
    voiceEl.src = url; var p = voiceEl.play(); if (p && p.catch) p.catch(function () { S.voiceQ.push(url); toast('Ses mesajı geldi, ekrana dokunun'); });
  } catch (e) { }
}
document.addEventListener('pointerdown', function (e) { if (e.target.closest && e.target.closest('[data-ptt]')) { e.preventDefault(); ctx(); unlockVoice(); voiceStart(); } });
['pointerup', 'pointercancel'].forEach(function (n) { document.addEventListener(n, function () { if (vHold) voiceStop(); }); });
document.addEventListener('contextmenu', function (e) { if (e.target.closest && e.target.closest('[data-ptt]')) e.preventDefault(); });
document.addEventListener('click', function () { if (S.voiceQ.length) { voiceEl.src = S.voiceQ.shift(); voiceEl.play().catch(function () { }); } });
function iosHint(small) { var ios = /iphone|ipad/i.test(navigator.userAgent), sa = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone; if (sa || !ios) return ''; return '<p class="note">' + (small ? '' : '') + 'iPhone: Safari’de Paylaş → “Ana Ekrana Ekle”.</p>'; }
function geoNote() {
  if (S.geo === 'ok') return '';
  var t = { insecure: 'Bu adres güvenli değil (HTTPS değil). Konum yalnızca https:// adresinde çalışır.', denied: 'Konum izni verilmemiş. iPhone: Ayarlar > Gizlilik > Konum Servisleri > Safari Web Siteleri > “Uygulamayı Kullanırken”. Safari’de adres çubuğundaki aA > Web Sitesi Ayarları > Konum > İzin Ver. Sonra aşağıdaki düğmelere basın.', wait: 'Konum alınıyor. Açık alanda birkaç saniye bekleyin.' }[S.geo] || 'Konum alınıyor…';
  return '<div class="box"><b class="err">' + (S.geo === 'wait' ? 'Konum bekleniyor' : 'Konum kapalı') + '</b><p>' + t + '</p><div class="chips wrap"><button class="xs" data-a="geo">Konumu tekrar dene</button><button class="xs" data-a="reload">Sayfayı yenile</button></div></div>';
}

var MINI = { unuttum: 1, sifirla: 1, incoming: 1, taken: 1, pmine: 1, sos: 1, otp: 1, legal: 1, onay: 1, izin: 1, sil: 1, destek: 1, kat: 1, kayit: 1, belge: 1, bekle: 1, pick: 1, nomatch: 1, pickup: 1, fare: 1, sum: 1, done: 1, profil: 1, sikayet: 1 };
function openCalls() { return S.pn.list.filter(function (i) { return !i.ilgilendi && !S.dis[i.id]; }); }
function takenCalls() { return S.pn.list.filter(function (i) { return i.ilgilendi && !S.dis[i.id]; }); }
function PANO() { return !!(S.cfg && S.cfg.pano); }
function screen() {
  if (S.view) return 'legal';
  if (!S.me) return S.auth;
  var m = S.me;
  if (m.needConsent) return 'onay';
  var P = PANO();
  if (!S.izin && !P) return 'izin';
  if (m.status !== 'approved') return m.status === 'pending' && !(m.lic && m.card) && !P ? 'belge' : 'bekle';
  if (S.nav === 'sos') return 'sos';
  if (P) { if (S.dk && S.dk.verify) return 'dkverify'; if (S.nav.indexOf('durak') === 0) { if (!S.dk) return 'dkload'; if (!S.dk.member) return S.nav === 'durak:kur' ? 'dkfound' : 'dkjoin'; return S.nav === 'durak:bilgi' ? 'dkinfo' : 'durak'; } if (S.nav === 'davet') return 'davet'; if (S.nav.indexOf('msg:') === 0 && cmCall()) return 'cmsg'; if (S.nav === 'odalar') return 'rooms'; if (S.nav.indexOf('oda:') === 0) return 'room'; if (S.pn.mine) return 'pmine'; if (takenCalls().length) return 'taken'; if (!S.me.avail && ['destek', 'profil', 'sikayet'].indexOf(S.nav) < 0) return 'offline'; if (openCalls().length) return 'incoming'; return ['destek', 'profil', 'sikayet'].indexOf(S.nav) > -1 ? S.nav : 'pano'; }
  var t = S.tr;
  if (t) {
    if (t.role === 'A') return { searching: 'search', nomatch: 'nomatch', matched: 'match' }[t.status] || 'done';
    return { matched: 'toA', pickup: 'pickup', ride: 'ride', fare: 'fare', done: 'sum' }[t.status] || 'home';
  }
  if (S.call) return 'call';
  return S.nav;
}
function mapFor(s) {
  if (s === 'login') return heroBig();
  if (s === 'kat' || s === 'kayit' || s === 'belge' || s === 'bekle' || s === 'onay' || s === 'izin' || s === 'otp') return heroSmall();
  var P = 'M50 350L70 300L80 252';
  if (s === 'search') return base(pin(80, 250, 1));
  if (s === 'match' || s === 'toA') return base('<path d="' + P + '" fill="none" stroke="#173653" stroke-width="3" stroke-dasharray="2 6" stroke-linecap="round"/>' + pin(80, 250, 0) + tx(P, 9, '1'));
  if (s === 'ride') return base(pin(330, 300, 0) + tx('M70 262L100 176L260 235L330 300', 10, 'indefinite'));
  // ana akışta harita tam ekran, alt kısmı kutunun altında kalır: köprüyü yukarı al
  if (s === 'pano' || s === 'offline' || s === 'pmine' || s === 'incoming' || s === 'taken' || s === 'dkjoin' || s === 'dkfound' || s === 'dkload') return mainMap();
  if (s === 'durak') return dkMap();
  if (s === 'dkinfo' || s === 'dkverify') return '';
  return base(pin(80, 250, 0));
}
function sosBtn() { return '<button class="sosb" data-a="sos" aria-label="Acil durum">ACİL</button>'; }
function topbar(s) {
  if (s === 'pano' || s === 'offline' || s === 'dkjoin' || s === 'dkfound' || s === 'dkload' || s === 'pmine' || s === 'incoming' || s === 'taken') { var mm = S.me; return '<div class="top"><button class="cardc" data-a="nav" data-v="profil" aria-label="Profil"><span class="lg">' + logo(34) + '</span><span><span>' + esc(mm.name) + '</span><small>' + esc(mm.plaka || 'Katip') + '</small>' + (mm.durak ? '<small>' + esc(mm.durak) + '</small>' : '') + '</span></button>' + sosBtn() + '</div>'; }
  if (s !== 'home') return '';
  var m = S.me, tk = m.role === 'T';
  return '<div class="top"><button class="cardc" data-a="nav" data-v="profil" aria-label="Profil"><span class="lg">' + logo(34) + '</span><span><span>' + esc(m.name) + '</span><small>' + (tk ? esc(m.plaka) + ' · ' + esc(m.durak || 'Durak yok') : 'Katip · ' + esc(m.durak || '')) + '</small></span></button>' + (tk ? '<div class="cardc" style="padding:6px 8px 6px 14px">' + (m.avail ? 'Müsait' : 'Dolu') + '<button class="tog ' + (m.avail ? 'on' : '') + '" data-a="avail" aria-label="Müsait durumu"><i></i></button></div>' : '') + sosBtn() + '</div>';
}
function key() { var t = S.tr; return screen() + '|' + (t ? t.id + t.status + t.rated + (t.other ? t.other.name : '') + (t.lo || '') : '') + '|' + (S.call ? S.call.id : '') + '|' + (S.me ? S.me.status + S.me.avail + (S.me.lic ? 1 : 0) + (S.me.card ? 1 : 0) : '') + '|' + S.online + (S.view ? S.view.title : '') + S.sosSent + S.otpAt + S.ack + S.terms + S.mk + S.izin + S.geo + S.sup.length + S.supUnread + S.err + S.warn + S.upl + S.dir + S.semt + S.inf + S.consent + S.rsn + S.auth + S.durak + (t ? t.nCalls : '') + (S.pn ? S.pn.list.map(function (i) { return i.id; }).join(',') + (S.pn.mine ? S.pn.mine.id : '') : '') + S.pnPin + S.pnInf + (S.rooms ? S.rooms.length : '') + (S.pnMsg || '') + (S.pn.mine ? S.pn.mine.status : '') + (S.pn.mine ? (S.pn.mine.ilgi || []).length : '') + S.pn.list.map(function (i) { return i.ilgilendi ? 1 : 0; }).join('') + '|' + S.dkSig + S.dkVard + S.dkRad + S.dkObjAsk + S.dkQuitAsk;
}
function draw(force) {
  var k = key(); var ae = document.activeElement;
  if (!force && k === lastKey) return;
  if (!force && ae && ae.tagName === 'INPUT' && ae.dataset.k && k.split('|')[0] === lastKey.split('|')[0] && !S.err) return;
  lastKey = k;
  var s = screen(); melody(s === 'search' ? 'ring' : (s === 'call' || s === 'incoming') ? 'call' : null); var sc = $a.querySelector('.sheet'), st = sc ? sc.scrollTop : 0;
  var same = $a.dataset.s === s;
  $a.dataset.s = s;
  $a.innerHTML = (S.online ? '' : '<div class="bnr">Bağlantı yok, yeniden bağlanılıyor…</div>') + '<div class="map' + (MINI[s] ? ' mini' : '') + (s === 'login' ? ' tall' : '') + '">' + mapFor(s) + topbar(s) + (s !== 'home' && S.me && S.me.status === 'approved' && !S.me.needConsent && S.izin && s !== 'sos' && s.indexOf('dk') !== 0 && s !== 'durak' ? sosBtn() : '') + '</div><div class="sheet">' + SC[s]() + '</div>';
  var n = $a.querySelector('.sheet'); if (n && same) n.scrollTop = st;
  locSync();
  if (s === 'room') { var rmc = document.getElementById('rm'); if (rmc) rmc.scrollTop = rmc.scrollHeight; }
  startTimers(s);
}
var tmr = null;
function startTimers(s) {
  clearInterval(tmr); tmr = null;
  if (s === 'call' && S.call) { var c = S.call; tmr = setInterval(function () { var l = Math.max(0, c.exp - Date.now()), e = document.getElementById('cd'), b = document.getElementById('cb'); if (e) e.textContent = Math.ceil(l / 1000); if (b) b.style.width = (l / c.total * 100) + '%'; if (l <= 0) { S.call = null; draw(); } }, 200); }
  if (s === 'dkverify') { tmr = setInterval(function () { var e = document.getElementById('dkcd'); if (e) e.textContent = Math.max(0, Math.ceil((S.dkVerifyAt - Date.now()) / 1000)); }, 250); }
  if (s === 'search' && S.tr) { var t = S.tr, ex = Date.now() + t.ttl, tot = Math.max(1, t.ttl); tmr = setInterval(function () { var b = document.getElementById('pb'); if (b) b.style.width = Math.max(0, (ex - Date.now()) / tot * 100) + '%'; }, 200); }
  if (s === 'ride' && S.tr) { var t0 = Date.now() - 0; tmr = setInterval(function () { var a = document.getElementById('km'), b = document.getElementById('dk'); if (a) a.textContent = S.km.toFixed(1); if (b) b.textContent = Math.max(0, Math.round((Date.now() - (S.rideStart || t0)) / 60000)); }, 1000); if (!S.rideStart) S.rideStart = Date.now(); }
}

// ---------- olaylar ----------
function toOtp() { S.auth = 'otp'; S.otpCode = ''; S.err = ''; S.otpAt = Date.now(); draw(true); }
function after(j, okMsg) { if (j.error) { S.err = j.error; draw(true); return false; } S.err = ''; apply(j); if (okMsg) toast(okMsg); draw(true); return true; }
var A = {
  panoref: function () { panoLoad(); },
  rjoin: function (v) { api('POST', '/room/' + v + '/join').then(function (j) { if (j.error) { S.err = j.error; draw(true); return; } roomsLoad().then(function () { A.nav('oda:' + v); }); }); },
  rleave: function (v) { api('POST', '/room/' + v + '/leave').then(function () { roomsLoad(); A.nav('odalar'); }); },
  mkroom: function () { var n = (S.newRoom || '').trim(); if (n.length < 3) { S.err = 'Oda adı en az 3 harf olmalı.'; draw(true); return; } api('POST', '/rooms', { name: n }).then(function (j) { if (j.error) { S.err = j.error; draw(true); return; } S.err = ''; S.newRoom = ''; roomsLoad().then(function () { A.nav('oda:' + j.room.id); }); }); },
  rvrep: function () { api('POST', '/room/' + S.rm.id + '/report', { voice: true }).then(function (j) { toast(j.error ? j.error : 'Bildirildi, yönetim bakacak'); }); },
  rsend: function () { var tx = (S.say || '').trim(); if (!tx || !S.rm.id) return; api('POST', '/room/' + S.rm.id, { text: tx }).then(function (j) { if (j.error) { toast(j.error); return; } S.say = ''; var el = document.getElementById('say'); if (el) { el.value = ''; el.focus(); } }); },
  rrep: function (v) { api('POST', '/room/' + S.rm.id + '/report', { mid: v }).then(function () { toast('Bildirildi, yönetim bakacak'); }); },
  gecall: function () { openCalls().forEach(function (c) { S.dis[c.id] = 1; }); draw(true); },
  gecask: function (v) { S.cfmGec = v; draw(true); },
  devask: function () { S.cfmDev = true; draw(true); },
  devno: function () { S.cfmDev = false; draw(true); },
  gecno: function () { S.cfmGec = null; draw(true); },
  gec: function (v) { S.dis[v] = 1; S.cfmGec = null; draw(true); },
  acpick: function (v) { var x = (S.acList || [])[+v]; if (!x) return; var t = x.main + (x.sub ? ', ' + x.sub.split(/[,\/]/)[0].trim() : ''); S.semtQ = t.slice(0, 60); S.acPicked = S.semtQ; S.acList = []; api('POST', '/places/pick', { id: x.id, tok: acTok() }); S.acTok = null; var el = document.getElementById('semtq'); if (el) el.value = S.semtQ; acDraw(); },
  cmsend: function () { var tx = (S.cmText || '').trim(); if (!tx) return; var id = S.nav.slice(4); api('POST', '/ilan/' + id + '/msg', { text: tx }).then(function (j) { if (j.error) { toast(j.error); return; } S.cm = (S.cm || []).concat([{ mine: true, text: tx, ts: j.ts || Date.now() }]); S.cmText = ''; var el = document.getElementById('cmt'); if (el) { el.value = ''; el.focus(); } cmDraw(); }); },
  cmq: function (v) { S.cmText = v; A.cmsend(); },
  pmsg: function (v) { var k = v.split('|'); api('POST', '/ilan/' + k[0] + '/msg', { text: k.slice(1).join('|') }).then(function (j) { if (j.error) { toast(j.error); return; } S.pnMsg = 'Gönderildi: ' + k.slice(1).join('|'); draw(true); }); },
  pin: function () { S.pnPin = !S.pnPin; draw(true); },
  claim: function (v) { ctx(); unlockVoice(); api('POST', '/ilan/' + v + '/claim').then(function (j) { if (j.error) { S.err = j.error; toast(j.error); panoLoad(); return; } S.err = ''; chime('taken'); S.pn.list = S.pn.list.map(function (x) { return x.id === v ? j.ilan : x; }); draw(true); }); },
  ycard: function () { S.ycard = !S.ycard; draw(true); },
  invnew: function () { api('POST', '/invite', {}).then(function (j) { if (j.error) { S.err = j.error; } else { S.err = ''; S.inv = j; } draw(true); invQr(); }); },
  invcopy: function () { var c = S.inv && S.inv.codes[0]; if (!c) return; var t = location.origin + '/?davet=' + c.code; (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { toast('Bağlantı kopyalandı'); }, function () { prompt('Bağlantıyı kopyalayın:', t); }); },
  sebopen: function () { S.sebOpen = true; draw(true); },
  sebclose: function () { S.sebOpen = false; draw(true); },
  sebsel: function (v) { if (!SEB[v]) return; S.pnSeb = v; S.sebOpen = false; S.err = ''; draw(true); },
  pinf: function () { S.pnInf = !S.pnInf; draw(true); },
  ilanclose: function () { var i = S.pn.mine; if (!i) return; api('POST', '/ilan/' + i.id + '/close').then(function () { S.pn.mine = null; S.cfmDev = false; S.nav = 'home'; panoLoad(); }); },
  ilanver: function () {
    if (S.me && S.me.plaka && !S.pnSeb) { S.err = 'Devir sebebini seçin.'; draw(true); return; }
    if (!S.pnInf && localStorage.getItem('pnInf') !== '1') { S.err = 'Yolcuyu bilgilendirdiğinizi onaylayın.'; draw(true); return; }
    var send = function (la, ln) { api('POST', '/ilan', { semt: (S.semtQ || '').trim(), sebep: S.pnSeb, inf: true, lat: la, lng: ln }).then(function (j) { if (j.error) { S.err = j.error; draw(true); return; } S.err = ''; S.acList = []; S.acPicked = ''; S.pnSeb = ''; S.pn.mine = j.mine; if (j.mine) j.mine._exp = Date.now() + (j.mine.left || 20000); S.semt = ''; S.semtQ = ''; try { localStorage.setItem('pnInf', '1'); } catch (e) { } S.pnInf = false; draw(true); }); };
    if (S.pos && Date.now() - S.pos.t < 120000) send(S.pos.la, S.pos.ln);
    else if (navigator.geolocation && window.isSecureContext) navigator.geolocation.getCurrentPosition(function (p) { S.pos = { la: p.coords.latitude, ln: p.coords.longitude, t: Date.now() }; send(p.coords.latitude, p.coords.longitude); }, function () { toast('Konum alınamadı, konumsuz gönderildi'); send(); }, { enableHighAccuracy: true, timeout: 8000, maximumAge: 30000 });
    else send();
  },
  pwsend: function (via) { api('POST', '/pwreset', { phone: S.phone, via: via }).then(function (j) { if (j.error) { S.err = j.error; draw(true); return; } S.pwVia = via; S.auth = 'sifirla'; S.err = ''; S.code = ''; S.pin = ''; toast('Kod gönderildi (kayıtlıysanız ulaşır)'); draw(true); }); },
  pwdone: function () { api('POST', '/pwreset/confirm', { phone: S.phone, code: S.code, pin: S.pin }).then(function (j) { if (j.error) { S.err = j.error; draw(true); return; } S.auth = 'login'; S.err = ''; S.pin = ''; S.code = ''; toast('Şifreniz değişti. Giriş yapın.'); draw(true); }); },
  auth: function (v) { S.auth = v; S.err = ''; draw(true); },
  nav: function (v) { S.nav = v; S.err = ''; if (v === 'davet') api('GET', '/invite').then(function (j) { if (!j.error) { S.inv = j; draw(true); invQr(); } }); if (v.indexOf('msg:') === 0) { S.cm = []; S.cmText = ''; S.cu = S.cu || {}; S.cu[v.slice(4)] = 0; api('GET', '/ilan/' + v.slice(4) + '/chat').then(function (j) { S.cm = j.msgs || []; cmDraw(); }); } if (v === 'destek') { api('GET', '/support').then(function (j) { if (j.msgs) { S.sup = j.msgs; S.supUnread = 0; if (S.me) S.me.supUnread = 0; chatDraw(); draw(true); } }); } if (v === 'odalar') { roomsLoad(); } if (v.indexOf('oda:') === 0) { var rid_ = v.slice(4); S.rm = { id: rid_, msgs: [] }; S.say = ''; api('GET', '/room/' + rid_).then(function (j) { if (j.msgs) { S.rm.msgs = j.msgs; seen(rid_); roomDraw(); } }); } if (v === 'pick') { S.semt = ''; S.q = ''; S.inf = false; } if (v === 'sikayet') { S.rsn = ''; S.note = ''; } draw(true); },
  durak: function (v) { S.durak = v; draw(true); },
  login: function () { api('POST', '/login', { phone: S.phone, pin: S.pin }).then(function (j) { if (j.otp) { toOtp(); return; } if (after(j)) { boot2(); } }); },
  katlogin: function () { api('POST', '/login', { phone: S.phone, code: S.code }).then(function (j) { if (after(j)) { S.code = ''; boot2(); } }); },
  rol: function (v) { S.rol = v; if (v === 'k') S.plaka = ''; S.err = ''; draw(true); },
  register: function () { if (PANO() && S.rol !== 'k' && !String(S.plaka || '').trim()) { S.err = 'Taksi plakanızı yazın. Katipseniz yukarıdan “Katibim”i seçin.'; draw(true); return; } api('POST', '/register', { davet: S.davet, pin: S.pin, email: S.email, name: S.name, phone: S.phone, plaka: S.rol === 'k' ? '' : S.plaka, durak: S.durak, ack: S.ack, terms: S.terms, loc: S.loc, marketing: S.mk }).then(function (j) { if (j.otp) { toOtp(); return; } if (after(j)) { boot2(); } }); },
  otpgo: function () { api('POST', '/otp', { phone: S.phone, code: S.otpCode }).then(function (j) { if (after(j)) { S.otpCode = ''; boot2(); } }); },
  otpagain: function () { api('POST', '/otp', { phone: S.phone, resend: true }).then(function (j) { if (j.error) { S.err = j.error; } else { S.err = ''; S.otpAt = Date.now(); toast('Yeni kod gönderildi'); } draw(true); }); },
  otpback: function () { S.auth = 'login'; S.err = ''; S.otpCode = ''; draw(true); },
  refresh: function () { api('GET', '/me').then(function (j) { after(j, S.me && S.me.status === 'approved' ? 'Hesabınız onaylandı' : 'Henüz onaylanmadı'); }); },
  logout: function () { api('POST', '/logout', {}).then(function () { if (es) es.close(); es = null; S.me = null; S.tr = null; S.call = null; S.auth = 'login'; S.nav = 'home'; draw(true); }); },
  quick: function (v) { S.semt = v; S.dir = AN.indexOf(v) > -1 ? 'an' : 'av'; S.q = ''; S.inf = false; S.nav = 'pick'; draw(true); },
  dir: function (v) { S.dir = v; S.semt = ''; draw(true); },
  dist: function (v) { S.semt = v; draw(true); },
  infm: function () { S.inf = !S.inf; draw(true); },
  avail: function () { api('POST', '/avail', { avail: !S.me.avail }).then(function (j) { if (after(j)) { toast(PANO() ? (S.me.avail ? 'Çevrimiçisiniz' : 'Çevrimdışısınız') : (S.me.avail ? 'Müsaitsiniz' : 'Dolu görünüyorsunuz')); if (PANO()) { if (S.me.avail) { posTick(); panoLoad(); } } wake(); } }); },
  start: function () { if (!S.semt) { S.err = 'Önce bir semt seçin.'; draw(true); return; } if (S.me.role === 'T' && !S.inf) { S.err = 'Önce yolcuyu bilgilendirin.'; draw(true); return; } api('POST', '/transfer', { semt: S.semt, dir: S.dir, inf: S.inf, lat: S.pos ? S.pos.la : undefined, lng: S.pos ? S.pos.ln : undefined }).then(after); },
  cancel: function () { api('POST', '/transfer/' + S.tr.id + '/cancel', {}).then(function (j) { after(j); }); },
  widen: function () { api('POST', '/transfer/' + S.tr.id + '/widen', {}).then(after); },
  resend: function () { api('POST', '/transfer/' + S.tr.id + '/resend', {}).then(function (j) { if (after(j)) toast('Çağrı yeniden gönderildi'); }); },
  handed: function () { api('POST', '/transfer/' + S.tr.id + '/handed', {}).then(after); },
  arrived: function () { api('POST', '/transfer/' + S.tr.id + '/arrived', {}).then(function (j) { S.adres = ''; after(j); }); },
  giveup: function () { api('POST', '/transfer/' + S.tr.id + '/giveup', {}).then(function (j) { if (after(j)) toast('Vazgeçtiniz, puanınız düşmedi'); }); },
  msg: function (v) { api('POST', '/transfer/' + S.tr.id + '/msg', { text: v }).then(function (j) { if (j.error) toast(j.error); else toast('Gönderildi: ' + v); }); },
  begin: function () { if (!S.adres.trim()) { S.err = 'Adres girmeden yolculuk başlamaz.'; draw(true); return; } S.km = 0; S.rideStart = Date.now(); api('POST', '/transfer/' + S.tr.id + '/begin', { adres: S.adres }).then(after); },
  endride: function () { var id = S.tr.id; S.tutar = ''; S.warn = ''; api('POST', '/transfer/' + id + '/end', { km: S.km }).then(after); },
  fare: function () { var id = S.tr.id; api('POST', '/transfer/' + id + '/fare', { tutar: S.tutar, confirm: !!S.warn }).then(function (j) { if (j.warn) { S.warn = j.warn; S.err = ''; draw(true); return; } S.warn = ''; localStorage.removeItem('km' + id); S.rated = 0; after(j); }); },
  rate: function (v) { S.rated = +v; api('POST', '/transfer/' + S.tr.id + '/rate', { n: +v }).then(function (j) { if (j.error) toast(j.error); else { apply(j); draw(true); toast('Puanınız kaydedildi'); } }); },
  close: function () { api('POST', '/transfer/' + S.tr.id + '/close', {}).then(function (j) { S.nav = 'home'; S.rated = 0; S.rideStart = 0; after(j); }); },
  accept: function () { var c = S.call; api('POST', '/transfer/' + c.id + '/accept', {}).then(function (j) { if (j.error) { S.call = null; toast(j.error); draw(true); return; } S.call = null; apply(j); draw(true); }); },
  decline: function () { var c = S.call; S.call = null; draw(true); api('POST', '/transfer/' + c.id + '/decline', {}); },
  rsn: function (v) { S.rsn = v; draw(true); },
  sendrep: function () { if (!S.rsn) { S.err = 'Bir konu seçin.'; draw(true); return; } api('POST', '/report', { reason: S.rsn, note: S.note, tid: S.tr ? S.tr.id : '' }).then(function (j) { if (j.error) { S.err = j.error; draw(true); } else { S.err = ''; S.nav = 'home'; toast('Şikâyetiniz iletildi'); draw(true); } }); },
  sos: function () { S.sosPrev = S.nav; S.sosSent = false; S.nav = 'sos'; S.err = ''; draw(true); },
  sosback: function () { S.nav = S.sosPrev && S.sosPrev !== 'sos' ? S.sosPrev : 'home'; draw(true); },
  sos112: function () { if (!S.sosSent) A.sossend(); },
  sossend: function () { var go = function (la, ln) { api('POST', '/sos', { lat: la, lng: ln }).then(function (j) { if (j.error) { S.err = j.error; } else { S.sosSent = true; S.err = ''; vib(300); } draw(true); }); }; if (S.pos) go(S.pos.la, S.pos.ln); else if (navigator.geolocation) navigator.geolocation.getCurrentPosition(function (p) { go(p.coords.latitude, p.coords.longitude); }, function () { go(null, null); }, { timeout: 4000, maximumAge: 60000 }); else go(null, null); },
  tog: function (v) { S[v] = !S[v]; draw(true); },
  legal: function (v) { api('GET', '/legal/' + v).then(function (j) { if (j.error) { toast(j.error); return; } S.view = j; draw(true); var sh = document.querySelector('.sheet'); if (sh) sh.scrollTop = 0; }); },
  legalback: function () { S.view = null; draw(true); },
  consent: function () { api('POST', '/consent', { ack: S.ack, terms: S.terms, marketing: S.mk }).then(function (j) { if (after(j)) { startGeoIfReady(); } }); },
  izin: function () { S.izin = true; try { localStorage.setItem('izin', '1'); } catch (e) { } startGeoIfReady(); draw(true); },
  mkt: function () { api('POST', '/marketing', { on: !S.me.mk }).then(function (j) { if (after(j)) toast(S.me.mk ? 'Duyuru bildirimleri açık' : 'Duyuru bildirimleri kapalı'); }); },
  delacc: function () { api('POST', '/account/delete', { confirm: true }).then(function (j) { if (j.error) { S.err = j.error; draw(true); return; } if (es) es.close(); es = null; S.me = null; S.tr = null; S.call = null; S.auth = 'login'; S.nav = 'home'; S.err = ''; S.ack = S.terms = S.mk = false; toast('Hesabınız silindi'); draw(true); }); },
  sendsup: function () { var tx = S.supText.trim(); if (!tx) { S.err = 'Mesaj yazın.'; draw(true); return; } api('POST', '/support', { text: tx }).then(function (j) { if (j.error) { S.err = j.error; draw(true); } else { S.err = ''; S.supText = ''; S.sup = j.msgs; draw(true); chatDraw(); } }); },
  snd: function () { snd.on = !snd.on; try { localStorage.setItem('snd', snd.on ? '1' : '0'); } catch (e) { } if (!snd.on) stopMel(); draw(true); },
  geo: function () { if (!navigator.geolocation) { toast('Bu cihazda konum yok'); return; } navigator.geolocation.getCurrentPosition(function (p) { gotPos(p); toast('Konum alındı'); }, function (e) { S.geo = e.code === 1 ? 'denied' : 'wait'; toast(e.code === 1 ? 'İzin verilmedi' : 'Konum alınamadı, tekrar deneyin'); draw(true); }, { enableHighAccuracy: true, timeout: 20000 }); },
  reload: function () { location.reload(); },
  install: function () { if (deferred) { deferred.prompt(); deferred = null; } }
};
// ---------- Durak sırası (Sıra Durak entegrasyonu) ----------
// Sıra sunucuda tutulur: sıra saati sunucunun saatidir, kimse kimsenin önüne geçemez.
// "Sıra al" yalnızca durak alanının içindeyken çalışır. Durağa yalnızca davetle (kod veya QR) girilir.
var VARD = ['Sabahçı', 'Akşamcı', 'Tam gün'];
S.dk = null; S.dkSig = ''; S.dkCode = ''; S.dkVard = 'Tam gün'; S.dkName = ''; S.dkRad = 60; S.dkObjAsk = ''; S.dkQuitAsk = false; S.dkVerifyAt = 0;
function dkSet(d) { if (!d) return; S.dkVerifyAt = d.verify ? Date.now() + d.verify.left : 0; var c = JSON.parse(JSON.stringify(d)); if (c.verify) c.verify.left = 0; S.dk = d; S.dkSig = JSON.stringify(c); }
function dkLoad() { return api('GET', '/durak').then(function (j) { if (j.error || !j.durak) return; var was = S.dk && S.dk.verify, fresh = !S.dk || !S.dk.member; dkSet(j.durak); if (S.dk.member && fresh) posTick(true); if (!was && S.dk.verify) { vib([400, 150, 400]); chime('sira'); } draw(); }); }
// Sıra alma, itiraz, doğrulama ve durak kurma o anki konumla yapılır.
function dkGeo(cb) { if (!navigator.geolocation || !window.isSecureContext) { cb({}); return; } navigator.geolocation.getCurrentPosition(function (p) { S.pos = { la: p.coords.latitude, ln: p.coords.longitude, t: Date.now() }; cb({ lat: p.coords.latitude, lng: p.coords.longitude, acc: Math.round(p.coords.accuracy || 0) }); }, function () { cb(S.pos && Date.now() - S.pos.t < 60000 ? { lat: S.pos.la, lng: S.pos.ln } : {}); }, { enableHighAccuracy: true, timeout: 8000, maximumAge: 10000 }); }
function dkPostGeo(p, b, ok) { return new Promise(function (r) { dkGeo(function (g) { r(dkPost(p, Object.assign({}, b || {}, g), ok)); }); }); }
function dkPost(p, b, ok) { return api('POST', '/durak' + p, b || {}).then(function (j) { if (j.error) { S.err = j.error; draw(true); return j; } S.err = ''; var wasM = S.dk && S.dk.member; apply(j); dkSet(j.durak); if (S.dk.member && !wasM) posTick(true); if (ok) toast(ok); draw(true); return j; }); }
function hhmm(ts) { var d = new Date(ts); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
function dkFlow() { var n = Date.now(), d = ((S.dk && S.dk.dep) || []).filter(function (t) { return n - t <= 3600000; }); if (d.length < 2) return { per: 6, cnt: d.length, known: false }; var span = (n - Math.min.apply(null, d)) / 60000; return { per: Math.max(1, span / d.length), cnt: d.length, known: true }; }
function dkEst(k) { return Math.max(1, Math.round(k * dkFlow().per)); }
function dkFlowTxt() { var f = dkFlow(); return f.known ? 'Son 1 saatte ' + f.cnt + ' taksi yolcu aldı, ortalama ' + Math.round(f.per) + ' dk\'da bir.' : 'Henüz yeterli hareket yok, ortalama 6 dk varsayıldı.'; }
function dkHead() { return !!(S.dk && S.dk.q && S.dk.q[0] && S.dk.q[0].me); }
// Üstten görünüş taksi, burnu sola
function carG() { var dark = '#173653'; return '<ellipse cx="32" cy="31" rx="27" ry="3" fill="rgba(0,0,0,.22)"/><rect x="3" y="3" width="56" height="26" rx="9" fill="#ffc222" stroke="' + dark + '" stroke-width="1.5"/><path d="M15 6.5h6l-2 19h-6a3 3 0 0 1-2-3v-13a3 3 0 0 1 4-3z" fill="' + dark + '" opacity=".85"/><rect x="23" y="7" width="22" height="18" rx="4" fill="#f0b400"/><rect x="30" y="11.5" width="9" height="9" rx="2" fill="' + dark + '"/><path d="M47 7h6a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3h-6z" fill="' + dark + '" opacity=".7"/>'; }
var DPER = 8, DTOP = 124, DGAP = 44;
function dkMapH(n) { return DTOP + (Math.max(1, Math.ceil(n / DPER)) - 1) * DGAP + 56; }
// Otopark zemini üstünde zikzak taksi şeridi: baş sol üstte, satırda 8 taksi, şerit taksi geldikçe uzar (boş park yeri çizilmez)
function dkMap() {
  var d = S.dk, q = d.q, n = q.length, rows = Math.max(1, Math.ceil(n / DPER)), H = dkMapH(n);
  function pos(i) { var r = Math.floor(i / DPER), c = i % DPER; return { r: r, x: r % 2 ? 306 - c * 37 : 52 + c * 37, y: DTOP + r * DGAP }; }
  var p = 'M26 ' + DTOP;
  for (var r = 0; r < rows; r++) { var y = DTOP + r * DGAP, last = r === rows - 1, end;
    if (r % 2 === 0) { end = last ? (n ? pos(n - 1).x + 26 : 80) : 322; p += ' H' + end; if (!last) p += ' A22 22 0 0 1 ' + end + ' ' + (y + DGAP); }
    else { end = last ? pos(n - 1).x - 26 : 38; p += ' H' + end; if (!last) p += ' A22 22 0 0 0 ' + end + ' ' + (y + DGAP); } }
  var F = 'font-family="DM Sans,sans-serif" font-weight="800"', cars = '';
  q.forEach(function (e, i) { var o = pos(i), me = e.me, fl = o.r % 2 ? ' scale(-1 1)' : '';
    cars += '<g' + (e.out ? ' opacity=".45"' : '') + '>' + (me ? '<rect x="' + (o.x - 20) + '" y="' + (o.y - 13) + '" width="40" height="26" rx="8" fill="none" stroke="#173653" stroke-width="2.2"/>' : '') +
      '<g transform="translate(' + o.x + ' ' + o.y + ')' + fl + ' scale(.54) translate(-31 -17)">' + carG() + '</g>' +
      '<circle cx="' + o.x + '" cy="' + o.y + '" r="7" fill="' + (me ? '#173653' : '#fff') + '" stroke="#173653" stroke-width="1.3"/><text x="' + o.x + '" y="' + (o.y + 3.2) + '" text-anchor="middle" ' + F + ' font-size="' + (i > 8 ? 8 : 9) + '" fill="' + (me ? '#ffc222' : '#173653') + '">' + (i + 1) + '</text>' +
      (me ? '<g transform="translate(' + (o.x - 14) + ' ' + (o.y - 29) + ')"><rect width="28" height="14" rx="7" fill="#173653"/><text x="14" y="10.2" text-anchor="middle" ' + F + ' font-size="9" fill="#ffc222">SEN</text></g>' : '') +
      (e.out ? '<circle cx="' + (o.x + 15) + '" cy="' + (o.y - 9) + '" r="3.5" fill="#e5372b"/>' : '') + '</g>'; });
  var dot = d.inside ? { x: 338, y: DTOP - 48 } : { x: 332, y: 44 };
  return '<svg class="dkmap" viewBox="0 0 360 ' + H + '" aria-hidden="true">' +
    '<rect x="6" y="' + (DTOP - 32) + '" width="348" height="' + (H - DTOP + 24) + '" rx="18" fill="rgba(23,54,83,.07)" stroke="#173653" stroke-width="1.6" stroke-dasharray="6 6"/>' +
    '<g transform="translate(262 ' + (DTOP - 44) + ')"><rect width="90" height="22" rx="11" fill="#173653"/><text x="45" y="15" text-anchor="middle" ' + F + ' font-size="11" fill="#ffc222">DURAK ' + d.stand.radius + ' m</text></g>' +
    '<path d="' + p + '" fill="none" stroke="#8f99a4" stroke-width="30" stroke-linecap="round" stroke-linejoin="round"/><path d="' + p + '" fill="none" stroke="#ffc222" stroke-width="1.4" stroke-dasharray="6 6" stroke-linecap="round"/>' +
    '<g transform="translate(10 ' + (DTOP - 36) + ')"><rect x="6" y="14" width="3" height="20" fill="#173653"/><rect width="44" height="18" rx="5" fill="#ffc222" stroke="#173653" stroke-width="1.5"/><text x="22" y="13" text-anchor="middle" ' + F + ' font-size="10" fill="#173653">TAKSİ</text></g>' +
    '<path d="M20 ' + DTOP + 'l8 -5.5v11z" fill="#fff"/>' + (n ? '' : '<text x="110" y="' + (DTOP + 4) + '" ' + F + ' font-size="13" fill="#fff">Durak boş</text>') + cars +
    '<circle cx="' + dot.x + '" cy="' + dot.y + '" r="13" fill="' + (d.inside ? 'rgba(27,156,74,.25)' : 'rgba(229,55,43,.25)') + '"/><circle cx="' + dot.x + '" cy="' + dot.y + '" r="6.5" fill="#173653" stroke="#fff" stroke-width="3"/></svg>';
}
function dkTop() { var m = S.me, d = S.dk; return '<div class="top"><button class="cardc" data-a="nav" data-v="profil" aria-label="Profil"><span class="lg">' + logo(34) + '</span><span><span>' + esc(m.name) + '</span><small>' + esc([m.plaka || 'Katip', d && d.stand ? d.stand.name : m.durak].filter(Boolean).join(' · ')) + '</small></span></button>' + sosBtn() + '</div>'; }
function vardSeg() { return '<div class="seg">' + VARD.map(function (v) { return '<button data-a="dkvard" data-v="' + v + '" class="' + (S.dkVard === v ? 'on' : '') + '">' + v + '</button>'; }).join('') + '</div>'; }
SC.dkload = function () { return '<div class="hcard"><p class="note" style="margin:0">Durak bilgisi yükleniyor…</p></div>' + tabs('durak'); };
SC.dkjoin = function () {
  return '<div class="hcard"><h1 class="dkh">Durağına katıl</h1><p class="dks">Durağa yalnızca kayıtlı bir şoförün davetiyle girilir. Ondan 6 haneli kodu iste ya da QR kodunu okut.</p>' +
    '<input class="fld dkin" data-k="dkCode" inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="Davet kodu" aria-label="Davet kodu" value="' + esc(S.dkCode) + '">' +
    '<span class="lbl">Vardiyan</span>' + vardSeg() + E() + '<button class="btn" data-a="dkjoin">Durağa katıl</button>' +
    '<div class="row2"><button class="btn ghost sm" data-a="dkqr">QR kodu okut</button><button class="btn ghost sm" data-a="nav" data-v="durak:kur">Durağını ekle</button></div></div>' + tabs('durak');
};
SC.dkfound = function () {
  return '<div class="hcard"><div class="row"><h1 class="dkh">Durağını ekle</h1><button class="xs" data-a="nav" data-v="durak">Geri</button></div><p class="dks">Bu bölüm yeni durak açmaz ve iş dağıtmaz. Çalıştığın, İBB ruhsatlı mevcut durağın sırasını telefonda tutar. Durağı ekleyen kişi kurucu olur, diğer şoförleri kod veya QR ile davet eder.</p>' +
    '<input class="fld" data-k="dkName" maxlength="30" placeholder="Durağın resmi adı (örn. Etiler Taksi Durağı)" aria-label="Durak adı" value="' + esc(S.dkName) + '">' +
    '<span class="lbl">Durak alanı</span><div class="seg">' + [40, 60, 100].map(function (r) { return '<button data-a="dkrad" data-v="' + r + '" class="' + (S.dkRad === r ? 'on' : '') + '">' + r + ' m</button>'; }).join('') + '</div>' +
    '<span class="lbl">Vardiyan</span>' + vardSeg() + E() + '<button class="btn" data-a="dkfound">Durağı ekle</button><p class="note" style="margin:0;text-align:left">Durağın yanında dururken ekleyin. Durak alanı, bulunduğunuz noktanın çevresinde bu yarıçapla belirlenir. Sıra yalnızca bu alanın içinden alınır.</p></div>' + tabs('durak');
};
SC.durak = function () {
  var d = S.dk, q = d.q, s = d.stand, my = -1; q.forEach(function (e, i) { if (e.me) my = i; });
  var h = '<div class="hcard"><div class="onl" style="margin:0"><span>' + (d.inside === true ? '<i class="dotg"></i> Duraktasın' : d.inside === false ? '<i class="dotr"></i> Durak dışındasın' : '<i class="dotr" style="background:#c3c9d1;box-shadow:none"></i> Konum alınıyor') + '</span><button class="xs" data-a="nav" data-v="durak:bilgi">Durak · Davet</button></div>';
  if (my < 0 && !(S.me && S.me.plaka)) {
    h += '<div class="dkc"><h1 class="dkh">Katip görünümü</h1><p class="dks">Sırayı buradan izlersiniz. Sıra yalnızca taksiciler içindir; şoförleri “Durak · Davet” bölümünden davet edebilirsiniz.</p></div>';
  } else if (my < 0) {
    h += '<div class="dkc"><h1 class="dkh">Sırada değilsin</h1><p class="dks">' + (q.length ? 'Şimdi sıra alırsan ' + (q.length + 1) + '. olursun · yaklaşık ' + dkEst(q.length) + ' dk' : 'Durak boş. Sıra alırsan ilk sen olursun.') + '</p>' +
      '<button class="round" data-a="dktake"' + (d.inside === false ? ' disabled' : '') + '><b>Sıra al</b><small>' + (d.inside === true ? 'Duraktasın' : d.inside === false ? 'Önce durağa gel' : 'Konumun kontrol edilir') + '</small></button></div><p class="note" style="margin:0">' + dkFlowTxt() + '</p>';
  } else if (my === 0) {
    h += '<div class="mypos kafa"><span class="mpn">1.</span><span><b>KAFADASIN</b><small>1. sıradasın. Yolcuyu alıp duraktan çıkarken “Yolcu aldım”a bas.</small></span></div>' +
      (S.dkPickAsk ? '<div class="cfm"><h2>Yolcuyu aldın mı?</h2><p>Onaylarsan sıradan çıkarsın, kafaya arkandaki taksi geçer.</p><button class="btn okb" data-a="dkpick">Evet, aldım</button><button class="btn ghost" data-a="dkpickno">Vazgeç</button></div>'
        : '<button class="btn okb" data-a="dkpickask">Yolcu aldım</button><button class="btn ghost" data-a="dkleave">Sıradan çık</button>');
  } else {
    h += '<div class="mypos"><span class="mpn">' + (my + 1) + '.</span><span><b>sıradasın</b><small>Önünde ' + my + ' taksi · yaklaşık ' + dkEst(my) + ' dk</small></span></div>' +
      '<div class="mprow"><span>Sıra saatin <b>' + hhmm(q[my].ts) + '</b></span><span>Şimdi sırada <b>' + esc(q[0].plaka) + '</b></span></div>';
  }
  if (my > -1 && d.inside === false) h += '<p class="err" style="margin:0;font-size:15px">Durak dışındasın. ' + s.tol + ' dk içinde dönmezsen sıran düşer.</p>';
  h += E() + '</div>';
  var L = '<div class="hcard"><div class="row"><h3>Sıra</h3><span class="mut">' + q.length + ' taksi</span></div>' + (q.length ? '<ol class="dkq">' + q.map(function (e, i) {
    var tg = (e.out ? '<span class="tg r">Dışarıda</span>' : '') + (e.ver ? '<span class="tg r">Doğruluyor</span>' : e.obj ? '<span class="tg y">İtiraz ' + e.obj + '/' + s.thr + '</span>' : '');
    var act = '';
    if (!e.me && d.inside !== false && !e.ver) act = e.iObj ? '<span class="tg">İtiraz ettin</span>' : S.dkObjAsk === e.uid ? '' : '<button class="xs" data-a="dkobjask" data-v="' + e.uid + '">İtiraz</button>';
    var row = '<li class="' + (e.me ? 'me' : '') + '"><span class="n">' + (i + 1) + '</span><span class="w"><b>' + esc(e.plaka) + (e.me ? ' · Sen' : '') + '</b><small>' + esc(e.name) + ' · ' + esc(e.vardiya) + ' · ' + hhmm(e.ts) + '</small></span><span class="t">' + tg + act + '</span></li>';
    if (S.dkObjAsk === e.uid) row += '<li class="ask"><span>' + esc(e.name) + ' durakta değil mi? İtirazın sıradaki herkese görünür.</span><span class="row2"><button class="btn sm" data-a="dkobj" data-v="' + e.uid + '">Evet, itiraz et</button><button class="btn ghost sm" data-a="dkobjno">Vazgeç</button></span></li>';
    return row; }).join('') + '</ol>' : '<p class="note" style="margin:0">Durak boş.</p>') +
    (my > 0 ? '<button class="lnk dklnk" data-a="dkleave">Sıradan çık</button>' : '') + '</div>';
  return dkTop() + '<div class="mapsp" style="aspect-ratio:360/' + (dkMapH(q.length) - 20) + '"></div>' + h + L + tabs('durak');
};
SC.dkverify = function () {
  var d = S.dk, left = Math.max(0, S.dkVerifyAt - Date.now());
  return '<span class="pill" style="align-self:flex-start">Konum doğrulama</span><h1 class="dkh">Durakta mısın?</h1><p>' + d.verify.n + ' şoför durakta olmadığını bildirdi. Süre dolmadan konumunu doğrula, yoksa sıran düşer.</p>' +
    '<div class="dkcd"><span id="dkcd">' + Math.ceil(left / 1000) + '</span><small>saniye</small></div>' + E() +
    '<button class="btn" data-a="dkverify">Konumumu doğrula</button><p class="note" style="margin:0">Telefonunun konumu durak alanının içindeyse sıran korunur ve itirazlar silinir.</p>';
};
SC.dkinfo = function () {
  var d = S.dk, s = d.stand, inv = d.invite, f = s.mine, qr = '';
  if (inv && window.qrcode) { try { var g = qrcode(0, 'M'); g.addData(location.origin + '/?durak=' + inv.code); g.make(); qr = g.createSvgTag({ cellSize: 4, margin: 1, scalable: true }); } catch (e) { } }
  function rule(lb, val, k) { return '<div class="row dkr"><span>' + lb + '</span>' + (f ? '<span class="stp"><button data-a="dkrule" data-v="' + k + '|-1" aria-label="Azalt">−</button><b>' + val + '</b><button data-a="dkrule" data-v="' + k + '|1" aria-label="Artır">+</button></span>' : '<b>' + val + '</b>') + '</div>'; }
  return '<div class="row"><h2 style="margin:0">' + esc(s.name) + '</h2><button class="xs" data-a="nav" data-v="durak">Geri</button></div>' +
    '<div class="dkinv"><b>Şoför davet et</b>' + (inv ? (qr ? '<div class="dkqr">' + qr + '</div>' : '') + '<div class="dkcode">' + inv.code.replace(/(\d{3})(\d{3})/, '$1 $2') + '</div><small>Kodu ya da QR\'ı yalnızca bu durağın şoförüne ver. 10 dk geçerli, tek kullanımlık.</small>' : '<small>Durağa yalnızca davetle girilir. Oluşturduğun kod 10 dk geçerli ve tek kullanımlıktır.</small>') +
    '<button class="btn acc" data-a="dkinvite">' + (inv ? 'Yeni kod oluştur' : 'Davet kodu oluştur') + '</button></div>' +
    '<div class="box"><div class="row"><b>Kurallar</b>' + (f ? '<span class="pill">Kurucu sensin</span>' : '<small class="mut">Kurucu: ' + esc(s.founder) + '</small>') + '</div>' +
    rule('Durak alanı', s.radius + ' m', 'radius') + rule('Dışarıda bekleme süresi', s.tol + ' dk', 'tol') + rule('İtiraz için gereken şoför', s.thr, 'thr') + (f ? '<button class="btn ghost sm" data-a="dkcenter">Durak alanını bulunduğum yere taşı</button>' : '') +
    (f ? (S.dkRen ? '<div class="sendrow"><input class="fld" data-k="dkName" maxlength="30" placeholder="Durağın yeni adı" aria-label="Durağın yeni adı" value="' + esc(S.dkName) + '"><button class="btn sm" data-a="dkrename">Kaydet</button></div>' : '<button class="lnk" style="align-self:flex-start;border:0;background:none;padding:4px 0;font-size:15px" data-a="dkren">Durağın adını değiştir</button>') : '<small class="mut">Kuralları ve durak adını yalnızca kurucu değiştirir.</small>') + '</div>' + E() +
    '<div class="box"><b>Şoförler (' + d.members.length + ')</b>' + d.members.map(function (m) { return '<div class="row dkr"><span>' + esc(m.name) + '<small class="mut" style="display:block">' + esc(m.plaka) + ' · ' + esc(m.vardiya) + '</small></span>' + (m.role === 'kurucu' ? '<span class="tg y">Kurucu</span>' : '') + '</div>'; }).join('') + '</div>' +
    '<div class="box"><b>Hareketler</b>' + (d.log.length ? d.log.map(function (l) { return '<div class="row dkr"><span>' + esc(l.t) + '</span><small class="mut">' + hhmm(l.ts) + '</small></div>'; }).join('') : '<small class="mut">Henüz hareket yok.</small>') + '</div>' +
    (S.dkQuitAsk ? '<div class="box"><b>Duraktan ayrılmak istiyor musun?</b><small>Sıradaysan sıran düşer. Tekrar girmek için yeni davet gerekir.</small><div class="row2"><button class="btn sm" style="background:var(--bad)" data-a="dkquit">Ayrıl</button><button class="btn ghost sm" data-a="dkquitno">Vazgeç</button></div></div>' : '<button class="lnk dklnk" data-a="dkquitask">Duraktan ayrıl</button>');
};
A.dkvard = function (v) { S.dkVard = v; draw(true); };
A.dkrad = function (v) { S.dkRad = +v; draw(true); };
A.dkjoin = function () { var c = String(S.dkCode || '').replace(/\D/g, ''); if (c.length !== 6) { S.err = 'Davet kodu 6 haneli olmalı.'; draw(true); return; } dkPost('/join', { code: c, vardiya: S.dkVard }, 'Durağa katıldın').then(function (j) { if (!j.error) { S.dkCode = ''; S.nav = 'durak'; draw(true); } }); };
A.dkqr = function () { api('GET', '/durak/qrdemo').then(function (j) { if (j.code) { S.dkCode = j.code; S.err = ''; toast('QR okundu'); draw(true); } else toast('Telefonunun kamerasını davet QR koduna tut. Açılan bağlantı kodu buraya otomatik yazar.'); }); };
A.dkfound = function () { var n = String(S.dkName || '').trim(); if (n.length < 3) { S.err = 'Durak adı en az 3 harf olmalı.'; draw(true); return; } dkPostGeo('/found', { name: n, radius: S.dkRad, vardiya: S.dkVard }, 'Durak eklendi. Şimdi şoförleri davet et.').then(function (j) { if (!j.error) { S.dkName = ''; S.nav = 'durak:bilgi'; draw(true); } }); };
A.dktake = function () { dkPostGeo('/take', {}, 'Sıra aldın'); };
A.dkleave = function () { dkPost('/leave', {}, 'Sıradan çıktın'); };
A.dkpickask = function () { S.dkPickAsk = true; draw(true); };
A.dkpickno = function () { S.dkPickAsk = false; draw(true); };
A.dkpick = function () { S.dkPickAsk = false; dkPost('/pick', {}, 'İyi yolculuklar'); };
A.dkpass = function () { dkPost('/pass', {}, 'Sıranı arkadakine geçtin'); };
A.dkobjask = function (v) { S.dkObjAsk = v; draw(true); };
A.dkobjno = function () { S.dkObjAsk = ''; draw(true); };
A.dkobj = function (v) { S.dkObjAsk = ''; dkPostGeo('/object', { uid: v }, 'İtirazın kaydedildi'); };
A.dkverify = function () { dkPostGeo('/verify', {}, 'Konumun doğrulandı, sıran korundu'); };
A.dkinvite = function () { dkPost('/invite', {}); };
A.dkrule = function (v) { var k = v.split('|'); dkPost('/rules', { key: k[0], dir: +k[1] }); };
A.dkcenter = function () { dkPostGeo('/rules', { center: 1 }, 'Durak alanı bulunduğun yere taşındı'); };
A.dkren = function () { S.dkRen = true; S.dkName = ''; draw(true); };
A.dkrename = function () { var n = String(S.dkName || '').trim(); if (n.length < 3) { S.err = 'Durak adı en az 3 harf olmalı.'; draw(true); return; } dkPost('/rules', { name: n }, 'Durak adı değişti').then(function (j) { if (!j.error) { S.dkName = ''; S.dkRen = false; draw(true); } }); };
A.dkquitask = function () { S.dkQuitAsk = true; draw(true); };
A.dkquitno = function () { S.dkQuitAsk = false; draw(true); };
A.dkquit = function () { S.dkQuitAsk = false; dkPost('/quit', {}, 'Duraktan ayrıldın').then(function (j) { if (!j.error) { S.nav = 'durak'; draw(true); } }); };
(function () { var nav0 = A.nav; A.nav = function (v) { if (String(v).indexOf('durak') === 0) { S.dkObjAsk = ''; S.dkQuitAsk = false; dkLoad(); } nav0(v); }; })();
var lastPing = Date.now(); document.addEventListener('pointerdown', function () { if (S.me && S.me.avail && Date.now() - lastPing > 300000) { lastPing = Date.now(); api('POST', '/ping', {}); } }, true);
document.addEventListener('click', function (e) { var la = e.target.closest && e.target.closest('.legal a'); if (la && /^\/[a-z-]+$/.test(la.getAttribute('href') || '')) { e.preventDefault(); A.legal(la.getAttribute('href').slice(1)); return; } var b = e.target.closest('[data-a]'); if (!b || b.disabled) return; ctx(); unlockVoice(); var f = A[b.dataset.a]; if (f) f(b.dataset.v); });
document.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target && e.target.id === 'say') { e.preventDefault(); A.rsend(); } });
document.addEventListener('input', function (e) { var k = e.target.dataset.k; if (!k) return; S[k] = e.target.value; if (k === 'q') dlr(); if (k === 'semtQ' && gOn()) acQuery(); if (k === 'rq') { var rl = document.getElementById('rlist'); if (rl) rl.innerHTML = roomListHtml(); } });
document.addEventListener('change', function (e) {
  if (!(e.target.dataset && e.target.dataset.file)) return; var f = e.target.files && e.target.files[0]; if (!f) return;
  var kind = e.target.dataset.file === 'card' ? 'card' : 'lic'; S.upl = f.name; S.err = ''; draw(true);
  shrink(f).then(function (blob) {
    return fetch('/api/' + kind, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': blob.type || 'application/octet-stream' }, body: blob }).then(function (r) { return r.json(); });
  }).then(function (j) { if (j.error) { S.upl = ''; S.err = j.error; draw(true); } else { apply(j); toast('Belge gönderildi'); draw(true); } }).catch(function () { S.upl = ''; S.err = 'Yükleme başarısız. Tekrar deneyin.'; draw(true); });
});
function shrink(f) {
  if (!/^image\//.test(f.type)) return Promise.resolve(f);
  return new Promise(function (ok) {
    var im = new Image(), u = URL.createObjectURL(f);
    im.onload = function () { var m = 1600, r = Math.min(1, m / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * r); c.height = Math.round(im.height * r); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); c.toBlob(function (b) { URL.revokeObjectURL(u); ok(b || f); }, 'image/jpeg', 0.85); };
    im.onerror = function () { ok(f); }; im.src = u;
  });
}

// ---------- canlı bağlantı ----------
function connect() {
  if (es) es.close();
  es = new EventSource('/api/events');
  es.onopen = function () { S.online = true; api('GET', '/me').then(function (j) { if (!j.error) { apply(j); } draw(); }); };
  es.onerror = function () { S.online = false; draw(); };
  es.addEventListener('tr', function (e) { S.tr = JSON.parse(e.data); trChanged(); if (S.tr && S.tr.status === 'done') { /* tamamlandı */ } draw(); });
  es.addEventListener('me', function (e) { var m = JSON.parse(e.data); var was = S.me && S.me.status; S.me = m; if (was !== 'approved' && m.status === 'approved') { toast('Hesabınız onaylandı'); vib(200); boot2(); } draw(); });
  es.addEventListener('call', function (e) { var c = JSON.parse(e.data); if (S.tr || !S.me || !S.me.avail) return; c.exp = Date.now() + c.ttl; c.total = c.ttl; S.call = c; vib([300, 120, 300, 120, 300]); draw(true); });
  es.addEventListener('callEnd', function (e) { var d = JSON.parse(e.data); if (S.call && S.call.id === d.id) { S.call = null; if (d.taken) toast('Çağrıyı başka taksici aldı'); draw(true); } });
  es.addEventListener('msg', function (e) { var d = JSON.parse(e.data); toast(d.from + ': ' + d.text); vib([200, 100, 200]); chime('msg'); });
  es.addEventListener('support', function (e) { var d = JSON.parse(e.data); S.sup.push({ f: 'a', t: d.t, ts: d.ts }); if (screen() === 'destek') { chatDraw(); api('GET', '/support'); } else { S.supUnread++; toast('Yönetimden mesaj: ' + d.t.slice(0, 60)); draw(true); } vib(200); beep(); });
  es.addEventListener('voice', function (e) { var d = JSON.parse(e.data); playVoice(d); });
  es.addEventListener('cvoice', function (e) { var d = JSON.parse(e.data); playVoice(d); if (!d.voice) return; if (S.nav === 'msg:' + d.id) { S.cm = (S.cm || []).concat([{ mine: false, voice: d.voice, ts: d.ts }]); cmDraw(); } else { S.cu = S.cu || {}; S.cu[d.id] = (S.cu[d.id] || 0) + 1; draw(true); } });
  es.addEventListener('rooms', function () { roomsLoad(); });
  es.addEventListener('durak', function () { dkLoad(); });
  es.addEventListener('rvoice', function (e) { var d = JSON.parse(e.data); if (S.nav !== 'oda:' + d.room) return; S.rvoice = { from: d.from, ts: Date.now() }; var sp = document.getElementById('spk'); if (sp) sp.innerHTML = spkHtml(); playVoice(d); });
  es.addEventListener('room', function (e) { var d = JSON.parse(e.data); var r = S.rooms.filter(function (x) { return x.id === d.room; })[0];
    if (d.del) { if (S.rm.id === d.room) { S.rm.msgs = S.rm.msgs.filter(function (m) { return m.id !== d.del; }); roomDraw(); } return; }
    if (r) { r.last = d.msg.ts; r.n++; }
    if (S.nav === 'oda:' + d.room) { S.rm.msgs.push(d.msg); seen(d.room); roomDraw(); } else if (d.msg.uid !== (S.me && S.me.id)) { if (S.nav === 'odalar' || S.nav === 'home') draw(true); } });
  es.addEventListener('pano', function (e) { var d = JSON.parse(e.data); if (d.kind === 'autooff') { if (S.me) S.me.avail = false; toast('2 saattir işlem yapmadığınız için çevrimdışı oldunuz'); vib(200); draw(true); return; } if (d.kind === 'new') { toast('Yeni devir ilanı' + (d.semt ? ': ' + d.semt : '')); vib([400, 150, 400, 150, 400]); beep(); } else if (d.kind === 'alindi') { toast(d.by + ' ilanınızı aldı'); vib([300, 120, 300, 120, 500]); chime('taken'); } else if (d.kind === 'msg') { if (S.nav === 'msg:' + d.id) { S.cm = (S.cm || []).concat([{ mine: false, text: d.text, ts: d.ts }]); cmDraw(); vib(120); chime('msg'); } else { S.cu = S.cu || {}; S.cu[d.id] = (S.cu[d.id] || 0) + 1; toast(d.from + ': ' + d.text); vib([200, 100, 200]); chime('msg'); draw(true); } } else if (d.kind === 'expired') { toast('Kimse almadı, tekrar gönderin'); vib([200, 100, 200]); } else if (d.kind === 'closed') { toast('İlan kapatıldı'); } else if (d.kind === 'ilgi') { toast(d.by + ' ilanınızla ilgileniyor'); vib([300, 120, 300]); beep(); } panoLoad(); });
  es.addEventListener('info', function (e) { var d = JSON.parse(e.data); toast(d.text); if (d.snd === 'sira') { vib([500, 150, 500, 150, 500]); chime('sira'); } else vib(200); });
  es.addEventListener('pos', function () { /* karşı tarafın canlı konumu: ETA için sunucudan gelir */ });
}
// ---------- konum ----------
function hav(a, b, c, d) { var R = 6371, r = Math.PI / 180, dl = (c - a) * r, dn = (d - b) * r, x = Math.sin(dl / 2) * Math.sin(dl / 2) + Math.cos(a * r) * Math.cos(c * r) * Math.sin(dn / 2) * Math.sin(dn / 2); return 2 * R * Math.asin(Math.sqrt(x)); }
function gotPos(p) {
  var la = p.coords.latitude, ln = p.coords.longitude, was = S.geo;
  S.geo = 'ok'; S.pos = { la: la, ln: ln, at: Date.now() };
  if (S.tr && S.tr.role === 'B' && S.tr.status === 'ride' && p.coords.accuracy <= 60) {
    if (last) { var d = hav(last.la, last.ln, la, ln); if (d >= 0.01 && d < 0.5) { S.km += d; try { localStorage.setItem('km' + S.tr.id, S.km); } catch (x) { } } }
    last = { la: la, ln: ln };
  } else last = null;
  if (was !== 'ok') { sendLoc(true); draw(true); }
}
function geoErr(e) { if (e.code === 1) S.geo = 'denied'; else if (!S.pos) S.geo = 'wait'; draw(); }
function sendLoc(force) { if (!S.pos || !S.me || !S.online) return; if (!force && Date.now() - lastLoc < 7000) return; lastLoc = Date.now(); api('POST', '/loc', { lat: S.pos.la, lng: S.pos.ln }); }
var geoOn = false;
function startGeo() {
  if (geoOn) return; geoOn = true;
  if (!window.isSecureContext) { S.geo = 'insecure'; return; }
  if (!navigator.geolocation) { S.geo = 'denied'; return; }
  navigator.geolocation.watchPosition(gotPos, geoErr, { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 });
  // Telefon duruyorsa watchPosition yeni konum vermez. Her 10 sn konumu yenile ve sunucuya yolla.
  setInterval(function () { if (!S.me) return; navigator.geolocation.getCurrentPosition(gotPos, geoErr, { enableHighAccuracy: false, maximumAge: 10000, timeout: 15000 }); sendLoc(false); }, 10000);
}
function wake() { try { if (navigator.wakeLock && document.visibilityState === 'visible') navigator.wakeLock.request('screen').then(function (l) { wl = l; }).catch(function () { }); } catch (e) { } }
document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') { wake(); if (S.me) api('GET', '/me').then(function (j) { if (!j.error) { apply(j); draw(); } }); } });
window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferred = e; });
window.addEventListener('online', function () { if (S.me) connect(); });
var posT = null;
function posTick(once) { if (!navigator.geolocation || !S.me) return; if (!once && !S.me.avail && !(S.dk && S.dk.member)) return; navigator.geolocation.getCurrentPosition(function (p) { S.pos = { la: p.coords.latitude, ln: p.coords.longitude, t: Date.now() }; if (S.me && (S.me.avail || (S.dk && S.dk.member))) api('POST', '/pos', { lat: p.coords.latitude, lng: p.coords.longitude, acc: Math.round(p.coords.accuracy || 0) }); }, function () { }, { enableHighAccuracy: true, maximumAge: 15000, timeout: 10000 }); }
function startGeoIfReady() { if (PANO()) { if (S.me && S.me.status === 'approved' && !posT) { posTick(true); posT = setInterval(posTick, 20000); } return; } if (S.me && S.izin && !S.me.needConsent) startGeo(); }
// QR ile gelen davet: /?durak=123456
(function () { try { var dv = /[?&]davet=([A-Za-z0-9]{6})/.exec(location.search); if (dv) { S.davet = dv[1].toUpperCase(); S.auth = 'kayit'; history.replaceState(null, '', location.pathname); } } catch (e) { } })();
(function () { try { var m = /[?&]durak=(\d{6})/.exec(location.search); if (m) { S.dkCode = m[1]; S.nav = 'durak'; history.replaceState(null, '', location.pathname); } } catch (e) { } })();
function boot2() { if (!S.me) return; if (PANO() && S.me.status === 'approved') { panoLoad(); roomsLoad(); dkLoad(); } connect(); wake(); startGeoIfReady(); }
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(function () { });
// ---------- açılış ----------
fetch('/api/config').then(function (r) { return r.json(); }).then(function (c) { S.cfg = c; if (c.pano && S.me && S.me.status === 'approved') panoLoad(); draw(true); }).catch(function () { });
api('GET', '/me').then(function (j) { if (!j.error) { apply(j); boot2(); } draw(true); });
draw(true);

// Kendi ilanının geri sayımı ve 1 → 5 km halkaları (0, 5, 9, 13, 17. saniye)
setInterval(function () { var t = document.getElementById('mcdt'), b = document.getElementById('mcdb'), w = document.getElementById('mwv'), m = S.pn && S.pn.mine; if (!t || !m || !m._exp) return; var ms = m._exp - Date.now(), el = 20000 - ms, k = el >= 17000 ? 4 : el >= 13000 ? 3 : el >= 9000 ? 2 : el >= 5000 ? 1 : 0; t.textContent = Math.max(0, Math.ceil(ms / 1000)) + ' sn'; if (b) b.style.width = Math.max(0, Math.min(100, el / 200)) + '%'; if (w) Array.prototype.forEach.call(w.children, function (c, ix) { c.className = ix < k ? 'done' : ix === k ? 'cur' : ''; }); }, 250);
setInterval(function () { if (!S.pn || !S.pn.list) return; S.pn.list.forEach(function (c) { var b = document.getElementById('cb-' + c.id), t = document.getElementById('ct-' + c.id); if (!b || !c._exp) return; var ms = c._exp - Date.now(); b.style.width = Math.max(0, Math.min(100, ms / 200)) + '%'; if (t) t.textContent = Math.max(0, Math.ceil(ms / 1000)) + ' sn'; if (ms <= 0 && !c._gone) { c._gone = true; setTimeout(panoLoad, 400); } }); }, 250);
setInterval(function () { var r = document.getElementById('cdr'), t = document.getElementById('cdt'), c = S.pn && S.pn.list && S.pn.list[0]; if (!r || !c || !c._exp) return; var ms = c._exp - Date.now(), C = 2 * Math.PI * 22; r.style.strokeDashoffset = (C * (1 - Math.max(0, ms) / 20000)).toFixed(1); if (t) t.textContent = Math.max(0, Math.ceil(ms / 1000)); if (ms <= 0 && !c._gone) { c._gone = true; setTimeout(panoLoad, 400); } }, 250);
setInterval(function () { var b = document.getElementById('cdb'), t = document.getElementById('cdt'); if (!b || !S.pn) return; var c = S.pn.list && S.pn.list[0]; if (!c || !c._exp) return; var ms = c._exp - Date.now(); b.style.width = Math.max(0, Math.min(100, ms / 200)) + '%'; if (t) t.textContent = Math.max(0, Math.ceil(ms / 1000)) + ' sn'; if (ms <= 0 && !c._gone) { c._gone = true; setTimeout(panoLoad, 400); } }, 500);
})();
