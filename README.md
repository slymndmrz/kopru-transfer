# Köprü Transfer, pilot sürümü (PWA)

Bağımlılık yok. Yalnızca Node 18 veya üstü gerekir.

## Bilgisayarda deneme
    ADMIN_PASS=guclu-bir-sifre ADMIN_WA=905551112233 node server.js
(ADMIN_WA: isteğe bağlı WhatsApp numarası. Boşsa hiçbir telefon numarası gösterilmez. Destek için `SUPPORT_EMAIL` girin: giriş ekranında ve Destek ekranında bu adres görünür.)
Uygulama: http://localhost:3000  ·  Yönetim: http://localhost:3000/admin

## Telefonlarda deneme (HTTPS şart)
Konum ve ana ekrana ekleme yalnızca HTTPS'te çalışır. İki yol:
1. Hızlı deneme: bilgisayarda sunucuyu açıp `cloudflared tunnel --url http://localhost:3000` ile geçici HTTPS adres alın.
2. Kalıcı: Render, Railway veya Fly.io'ya yükleyin.
   - Start komutu: `npm start`
   - Ortam değişkenleri: `ADMIN_PASS` (zorunlu), `ADMIN_WA` (isteğe bağlı), `DATA_DIR` (kalıcı disk yolu, örn. /data)
   - Kalıcı disk (volume) bağlayın. Bağlamazsanız kayıtlar her yeniden başlatmada silinir.

## Pilot akışı
1. Taksici uygulamayı açar, "Yeni kayıt" ile ad, plaka girer, ruhsat fotoğrafı yükler.
2. Siz /admin sayfasından belgeyi görüp Onayla dersiniz. Telefonda ekran kendiliğinden açılır.
3. Katip: /admin > Katipler bölümünden ekleyin, çıkan davet kodunu katibe verin.
4. Test için /admin > Ayarlar'dan arama yarıçapını büyütebilirsiniz. Gerçek kullanımda 2 km.

## Bilinen sınırlar (sonraki sürüm)
- Uygulama kapalı veya ekran kilitliyken çağrı gelmez (Web Push henüz yok). Müsaitken uygulama açık ve ekran uyanık kalır.
- Harita çizim. Gerçek harita ve canlı taksi konumları yok. Navigasyon Yandex/Google Haritalar'a yönlendirir.
- Giriş yalnızca telefon numarasıyla (PIN yok). Aynı numaraya başka cihazdan girilirse eski cihazın oturumu kapanır. SMS doğrulama yok, numarayı bilen o taksicinin yerine girebilir. Yaygınlaşmadan önce SMS doğrulama eklenmeli.
- Sesli konuşma bas-konuş kısa ses mesajıdır (canlı telefon görüşmesi değil), eşleşmeden yolcuya ulaşana kadar açık. Mikrofon için HTTPS ve izin gerekir.
- iPhone'da titreşim çalışmaz. Çağrı melodisi için telefonun sessiz tuşu kapalı olmalı.
- Tek sunucu, tek dosya veritabanı. 50-100 taksiciye kadar pilot için yeterli.
- Kişisel veri (konum, telefon) tuttuğu için yaygınlaşmadan önce KVKK aydınlatma metni gerekir.

## Test
    npm test   (önce sunucuyu PORT=3111 DATA_DIR=/tmp/kt ADMIN_PASS=test ile başlatın)

## Destek yazışması
Taksiciler uygulamada "Yönetime yaz" ile size mesaj atar. /admin > Mesajlar bölümünden cevaplarsınız, cevap taksicinin ekranında anında çıkar. Yeni mesaj sayısı sekme başlığında görünür.

## Yasal metinler (KVKK) — YAYINDAN ÖNCE YAPIN
- Metinler `legal/*.md` içindedir. Köşeli parantezli yerler ortam değişkenleriyle dolar:
  `CONTROLLER_NAME`, `CONTROLLER_ADDR`, `CONTROLLER_EMAIL`, `HOST_NAME`, `HOST_COUNTRY`.
- Davetle üyelik: `INVITE_ONLY=1` (varsayılan). İlk kayıt olan kişi (kurucu) davetsiz girer; sonra herkes bir üyenin 7 günlük tek kullanımlık koduyla katılır. Yönetici panelinden 30 günlük kod üretilir. Belge, ruhsat veya kimlik istenmez.
- Hareketsizlik: `IDLE_MIN=120`. 2 saat hiçbir işlem yapmayan çevrimiçi kullanıcı çevrimdışı olur; tek dokunuşla tekrar çevrimiçi olur.
- Haftalık yedek maili: `BACKUP_PASS` (en az 10 karakter, kimseyle paylaşmayın) ve `BACKUP_EMAIL` (yoksa `CONTROLLER_EMAIL`). Veritabanı sıkıştırılıp AES-256-GCM ile şifrelenir, `.ttb` eki olarak gider. Açmak için: `node tools/yedek-ac.js dosya.ttb "şifre"`. Şifre yoksa mail atılmaz.
- Sayfalar: `/gizlilik`, `/aydinlatma`, `/kullanim`, `/acik-riza`, `/hesap-silme` (Play ve App Store için bu adresleri girin).
- Metinler taslaktır. Yayından önce bir avukata gösterin. Metni değiştirirseniz `server.js` içinde `LEGAL_V` tarihini güncelleyin; herkesten yeniden onay istenir.
- Kayıtta onay tarihi, sürümü ve IP saklanır. Hesap silme: Profil > Hesabımı sil.

## SMS doğrulama (OTP)
Taksici girişi ve kaydı 6 haneli SMS koduyla yapılır (5 dk geçerli, 5 deneme, 1 dk ara, saatte 5 kod).
Ayarlar (ortam değişkenleri):
- `SMS_PROVIDER=iletimerkezi`
- `SMS_KEY`, `SMS_HASH` (İleti Merkezi panelinden API anahtarı ve hash)
- `SMS_SENDER` (BTK onaylı başlık; onay gelene kadar boş bırakırsanız `APITEST` gider ve kullanıcıya sabit test mesajı ulaşır)
- `OTP_SALT` (rastgele uzun bir metin)
`SMS_PROVIDER` boşsa kod yalnızca sunucu günlüğüne yazılır, SMS gitmez (kendi denemeniz için).
Katipler telefon + davet koduyla girer, SMS gerekmez.

## Tarife ve acil durum
- Admin panelinde "Taksimetre tarifesi": açılış, km, dakika, bekleme oranı, gece zammı, tolerans. Zam gelince panelden güncelleyin; geçmişi kaydedilir. Panelde hesaplayıcı var.
- Beklenen tutar = açılış + km × km ücreti + süre × dakika ücreti × bekleme oranı (gece saatlerinde zamlı), ± tolerans.
- ACİL düğmesi: admin panelinde en üstte kırmızı kutu çıkar ve `SOS_PHONE` ayarındaki numaraya SMS gider (varsayılan 0542 848 92 71). Bunun için SMS ayarı yapılmış olmalı.

## İki sürüm (APP_MODE)

- Varsayılan: **Köprü Transfer** (yolcu devri, çağrı, km/tutar kontrolü, katip, belge yükleme).
- `APP_MODE=pano`: **Devir Panosu**. Yolcu eşleştirme, çağrı dağıtımı, tutar/km/ödeme, katip ve belge yükleme yok. A taksisi isteğe bağlı konum ekler, B konum vermez (istemci konum izni istemez, sunucu `/api/loc` ve `/api/transfer` kapalı). Hukuk metinleri `legal/pano/` altındadır.
- Aynı kod, iki ayrı Render servisi (`render.yaml` içinde ikisi de tanımlı), ayrı disk ve ayrı adres.

### Devir Panosu ayarları
- Kayıt: telefon + PIN (4-6 rakam) + isteğe bağlı e-posta. SMS doğrulaması yok, onay beklemeden başlar. PIN unutulursa admin `POST /api/admin/pin {id,pin}` ile sıfırlar. Hesap askıya almak admin panelindeki durum düğmesidir.
- Çağrı 10 dk açık kalır. `APP_CLAIM` boşsa ilk alan alır (varsayılan). `APP_CLAIM=ilgi` olursa birden fazla kişi ilgilenebilir, çağrı sahibi telefonla seçer.
- Hazır mesajlar `MSGS` listesindedir (serbest metin yok).
- Odalar: Genel, Avrupa, Anadolu, Havalimanı, Gece (server.js içindeki `ROOMS`). Yazılı sohbet, 48 saat saklanır, mesaj başına 280 karakter. Üyeler "Bildir" der, admin panelinde "Oda bildirimleri" bölümünden mesaj silinir veya hesap askıya alınır.
- Odalar kullanıcı tarafından kurulur (günde 3), 7 gün hareketsiz kullanıcı odaları silinir. Sesli oda: bas-konuş, ses canlı iletilir ve **hiçbir yerde saklanmaz** (`/api/room/:id/voice`). Son konuşan yalnızca bellekte 2 dk tutulur, "Bildir" ile admin'e düşer.
- Plaka PANO modunda isteğe bağlıdır (katip ve diğer üyeler için).


## Şifremi unuttum (Taksi Transfer / APP_MODE=pano)

Kullanıcı telefonunu yazar, kodu **SMS** veya **e-posta** ile alır, 6 haneli kodla yeni şifre belirler. Kod 10 dakika geçerli, 5 yanlış denemede iptal, telefon başına saatte 3 istek. Kayıtlı olup olmadığı belli edilmez.

- SMS: yukarıdaki `SMS_PROVIDER`, `SMS_KEY`, `SMS_HASH`, `SMS_SENDER` ayarları.
- E-posta (isteğe bağlı): `MAIL_PROVIDER=brevo` ve `BREVO_KEY`, ya da `MAIL_PROVIDER=resend` ve `RESEND_KEY`; ayrıca `MAIL_FROM` (doğrulanmış gönderen adres). Ayar yoksa kod yalnızca sunucu günlüğüne yazılır (kendi denemeniz için).
- Adres önerisi (isteğe bağlı): `GOOGLE_MAPS_KEY` (Google Cloud'da yalnızca **Places API (New)** açık, anahtar yalnızca bu API ile kısıtlı). `PLACES_DAILY_MAX` günlük üst sınırdır (varsayılan 3000 istek); dolunca öneri kapanır, yazılan semt yine gider. Google Cloud'da ayrıca günlük kota koyun. Anahtar yoksa yerel semt listesi kullanılır.
- 5651 trafik kaydı: `DATA_DIR/trafik/` altında günlük dosyalar, 1 yıl saklanır (`TRAFFIC_DAYS`, 365–730). Kalıcı disk şarttır. Yönetici panelinden gün gün indirilebilir.
- Anahtarları siz Render panelinde girersiniz.


## Durak sırası (Durak sekmesi)
- Durak kurulurken kurucunun o anki konumu durağın merkezi olur (alan 30–150 m). Kurucu merkezi sonradan taşıyabilir.
- Durağa yalnızca davetle girilir: 6 haneli kod veya QR (`/?durak=KOD` bağlantısı, telefon kamerasıyla okutulur). Kod 10 dk geçerli, tek kullanımlık.
- Sıra alma, itiraz ve konum doğrulama o anki konumla yapılır; konum bellekte en fazla 2 dk tutulur. Doğruluğu 150 m'den kötü konumlar yok sayılır.
- Konumu bilinmeyen şoför (ekranı kapalı telefon) cezalandırılmaz; yalnızca durak dışında olduğu görülen şoför, tolerans süresi (1–10 dk) aşılınca sıradan düşer. İtiraz eşiği dolarsa 60 sn içinde konum doğrulaması istenir.
