# Taksi Transfer: Render'a kurulum (adım adım)

Maliyet: Starter servis aylık 7 dolar + 1 GB disk aylık 0,25 dolar. Disk şart: üyeler, mesajlar, sesli mesajlar ve 1 yıllık trafik kayıtları (5651) orada durur. Ücretsiz plan disk vermez ve uyur, kullanmayın.

Şifre ve anahtarları yalnızca Render ekranına siz girin. Kimseye (Claude dahil) vermeyin.

## 1. GitHub
1. github.com'da ücretsiz hesap açın.
2. "New repository" > ad: kopru-transfer > **Private** > Create.
3. "uploading an existing file" bağlantısına tıklayın, zip'i açtığınız `KopruTransfer` klasörünün **içindeki** her şeyi sürükleyin (server.js, public, legal, render.yaml, package.json ...). Commit edin.

## 2. Render
1. render.com'da GitHub ile üye olun, kredi kartı ekleyin.
2. New > **Blueprint** > kopru-transfer deposunu seçin. render.yaml otomatik okunur, tek servis kurulur: **taksi-transfer** (Frankfurt).
3. Sorulan değerleri doldurun:
   - ADMIN_PASS: uzun, tahmin edilmesi zor bir yönetici şifresi
   - CONTROLLER_NAME / CONTROLLER_ADDR / CONTROLLER_EMAIL: ad soyadınız, adresiniz, e-postanız (yasal metinlerde ve Künye'de görünür)
   - HOST_NAME: Render Services Inc. · HOST_COUNTRY: Almanya (Frankfurt)
   - SUPPORT_EMAIL: destek için açtığınız e-posta
   - E-posta ile şifre sıfırlama: MAIL_PROVIDER (brevo veya resend), BREVO_KEY veya RESEND_KEY, MAIL_FROM (doğrulanmış gönderen adres)
   - SMS: SMS_KEY, SMS_HASH (İleti Merkezi), SMS_SENDER (onaylı başlık, onay gelene kadar boş)
   - GOOGLE_MAPS_KEY: adres önerisi için (aşağıya bakın). Boş bırakılırsa yerel semt listesi çalışır.
4. Deploy edin. 3-5 dakika sonra `https://taksi-transfer.onrender.com` gibi bir adres çıkar.

## 3. Google adres önerisi (isteğe bağlı)
1. console.cloud.google.com > yeni proje > Faturalandırma hesabı (kart) bağlayın.
2. "APIs & Services" > Library > **Places API (New)** > Enable. Başka API açmayın.
3. Credentials > Create credentials > API key. Anahtarı düzenleyin: "API restrictions" > yalnızca Places API (New).
4. "Quotas" bölümünde günlük üst sınır koyun (örn. günde 3000 istek). Ayrıca Billing > Budgets'tan aylık bütçe uyarısı kurun.
5. Anahtarı Render'da GOOGLE_MAPS_KEY olarak girin.

## 4. Kontrol
- Adresi telefonda açın. Chrome'da menü > "Ana ekrana ekle". iPhone'da Safari > Paylaş > "Ana Ekrana Ekle".
- /admin adresine ADMIN_PASS ile girin: odalar, trafik kayıtları, bildirimler buradan yönetilir.
- /gizlilik, /aydinlatma, /kullanim, /kunye, /hesap-silme adreslerinin açıldığını ve köşeli parantezli boşluk ([ADRES] gibi) kalmadığını görün.
- Yedekler diskte `backup` klasöründe günlük tutulur (son 7 gün).

## 5. Kendi alan adı (isteğe bağlı)
Alan adı (örn. taksitransfer.com) yıllık birkaç yüz TL. Render > Settings > Custom Domains'ten bağlanır.
