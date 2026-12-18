# Taksi Transfer'i Türkiye'de bir sunucuya kurmak

Veriler Türkiye'deki bir sunucuda durursa KVKK'ya göre yurt dışına aktarım olmaz. Bu yüzden standart sözleşme imzalamak ve Kurul'a bildirmek gerekmez.

Toplam süre: ilk seferde yaklaşık 1 saat.

## 1. Sunucu kiralayın (VPS)

VPS, kiraladığınız küçük bir bilgisayardır; internette 7/24 açık durur.

Seçerken bakılacaklar:

- **Veri merkezi:** Türkiye (çoğunlukla İstanbul). Sipariş sayfasında "Lokasyon: Türkiye/İstanbul" yazmalı.
- **İşletim sistemi:** Ubuntu 24.04 (veya 22.04).
- **Güç:** 2 GB RAM, 1–2 işlemci, 20 GB disk başlangıç için yeter.
- **Fatura:** şirketin Türkiye'de olduğu bir firma tercih edin (fatura ve KVKK sözleşmesi için kolaylık).

Bu boyutta Türkiye lokasyonlu VPS'ler ayda birkaç yüz TL'dir. Sipariş sonrası size bir **IP adresi** ve **root şifresi** gelir. Bunları kimseyle paylaşmayın.

Firmadan bir **veri işleme sözleşmesi (KVKK)** isteyin; çoğu firma hazır sözleşme verir.

## 2. Alan adı alın ve sunucuya bağlayın

1. Bir alan adı alın (örn. `taksitransfer.com` veya `.com.tr`).
2. Alan adının **DNS** ayarlarında iki kayıt açın:
   - `A` kaydı: ad `@`, değer: sunucunun IP adresi
   - `A` kaydı: ad `www`, değer: sunucunun IP adresi
3. Kaydın yayılması 5 dakika ile birkaç saat sürebilir.

## 3. Sunucuya bağlanın

Windows'ta **PowerShell**, Mac'te **Terminal** açın ve yazın:

    ssh root@SUNUCU_IP_ADRESI

İlk seferde "yes" yazın, sonra root şifresini girin.

## 4. Kodu sunucuya alın

GitHub'daki depo özel (private) olduğu için bir erişim anahtarı gerekir:

1. GitHub'da: Settings → Developer settings → Personal access tokens → Fine-grained tokens → **Generate new token**.
2. Sadece `kopru-transfer` deposunu seçin, izin olarak **Contents: Read-only** verin, oluşturun.
3. Sunucuda:

        git clone https://github.com/slymndmrz/kopru-transfer.git
        cd kopru-transfer

   Kullanıcı adı sorulunca GitHub adınızı, şifre sorulunca **anahtarı** yapıştırın.

## 5. Kurulumu çalıştırın

    sudo bash deploy/kurulum.sh taksitransfer.com

(`taksitransfer.com` yerine kendi alan adınızı yazın.)

Betik şunları yapar: Node.js'i kurar, uygulamayı kopyalar, uygulamanın her açılışta kendiliğinden başlamasını ayarlar, ücretsiz HTTPS sertifikası alır, güvenlik duvarını açar.

## 6. Ayarları girin

    sudo nano /etc/taksi-transfer.env

En az şunları doldurun:

- `ADMIN_PASS` (yönetim paneli şifresi)
- `CONTROLLER_NAME`, `CONTROLLER_ADDR`, `CONTROLLER_EMAIL`
- `HOST_NAME` (sunucu firmasının adı)
- SMS ve yedek ayarları hazır olunca `SMS_*` ve `BACKUP_*`

Kaydetmek için `Ctrl+O`, Enter, çıkmak için `Ctrl+X`. Sonra:

    sudo systemctl restart taksi-transfer

## 7. Kontrol edin

- Telefonda `https://ALAN_ADINIZ` açılmalı.
- `https://ALAN_ADINIZ/admin` yönetim paneli.
- Sorun olursa: `sudo journalctl -u taksi-transfer -n 50` son kayıtları gösterir.

İlk kaydolan kişi davet kodu olmadan girer ve plakası otomatik doğrulanmış sayılır. Önce kendiniz kaydolun.

## Güncelleme

Yeni sürüm GitHub'a gelince:

    cd kopru-transfer
    git pull
    sudo bash deploy/guncelle.sh

Veriler (`/var/lib/taksi-transfer`) ve ayarlar (`/etc/taksi-transfer.env`) korunur.

## Yedek

- Sunucu her gün kendi diskine yedek alır (son 7 gün).
- `BACKUP_PASS` ve `BACKUP_EMAIL` girilirse haftada bir şifreli yedek mailine gelir.
- Sunucu firmasının kendi "anlık görüntü (snapshot)" hizmeti varsa açın; disk bozulursa tek tıkla geri dönülür.

## KVKK notu

Sunucu Türkiye'de olunca ana veri yurt dışına çıkmaz. Yine de dikkat:

- **E-posta servisi** (Brevo, Resend) yurt dışındadır. Şifre sıfırlamayı SMS (İleti Merkezi, Türkiye) ile yapın ve e-posta servisini boş bırakın; o zaman yurt dışına e-posta adresi gitmez.
- **Haftalık yedek maili** şifrelidir; şifre yalnızca sizdedir. Yine de bu maili Türkiye'de tutulan bir e-posta hizmetine almak daha temizdir. Avukata sorun.
- **Google semt önerisi** yalnızca yazılan semt adını gönderir; kişi bilgisi gitmez. İsterseniz `GOOGLE_MAPS_KEY` boş bırakılır, yerel semt listesi kullanılır.
