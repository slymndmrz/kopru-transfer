# Taksi Transfer

Taksiciler arası haberleşme uygulaması (PWA). Üç bölümü var:

- **Devir ilanı:** yolculuğu mola, acil ihtiyaç, yorgunluk veya araç arızası yüzünden sürdüremeyen taksici, yolcunun rızasıyla yakındaki başka bir ruhsatlı taksiye ilan verir. Yaka (Anadolu/Avrupa) seçimi yoktur.
- **Durak sırası:** İBB ruhsatlı mevcut bir durağın sırasını telefonda tutar. Yeni durak açmaz, iş dağıtmaz.
- **Odalar:** yazılı sohbet ve bas-konuş sesli mesaj. Mesajlar 48 saat sonra silinir.

Uygulama yolcu taşımaz, yolcudan çağrı almaz, ücret toplamaz. Yolcu uygulamayı kullanmaz.

Bağımlılık yoktur. Node 18 veya üstü yeter.

## Sunucuya kurulum

Önerilen: Türkiye'de bir sunucu (veri yurt dışına çıkmaz). Adım adım rehber: [deploy/TURKIYE-SUNUCU.md](deploy/TURKIYE-SUNUCU.md). `render.yaml` Render için alternatif olarak duruyor.

## Bilgisayarda deneme

    ADMIN_PASS=guclu-bir-sifre node server.js

Uygulama: http://localhost:3000 · Yönetim: http://localhost:3000/admin

İlk kaydolan kişi davet kodu olmadan girer. Sonrakiler bir üyenin veya yönetimin davet koduyla kaydolur.

## Testler

    sh tests/hepsi.sh

Her test kendi geçici sunucusunu ve veri klasörünü açar.

## Ayarlar (Render'da girilir, koda yazılmaz)

| Ayar | Ne işe yarar |
| --- | --- |
| `ADMIN_PASS` | Yönetim paneli şifresi |
| `DATA_DIR` | Kalıcı disk yolu (Render: `/var/data`) |
| `CONTROLLER_NAME`, `CONTROLLER_ADDR`, `CONTROLLER_EMAIL` | Yasal metinlerdeki veri sorumlusu bilgileri |
| `SUPPORT_EMAIL` | Destek adresi |
| `HOST_NAME`, `HOST_COUNTRY` | Barındırma şirketi ve ülkesi (yasal metinlerde) |
| `INVITE_ONLY` | `1` (varsayılan): davetle üyelik |
| `IDLE_MIN` | Hareketsizlikte çevrimdışı olma süresi, dakika (varsayılan 120) |
| `SMS_PROVIDER`, `SMS_KEY`, `SMS_HASH`, `SMS_SENDER` | SMS (şifre sıfırlama, ACİL bildirimi). Boşsa kodlar yalnızca günlüğe yazılır |
| `SOS_PHONE` | ACİL bildiriminin gideceği numara |
| `MAIL_PROVIDER` (`brevo` veya `resend`), `BREVO_KEY` / `RESEND_KEY`, `MAIL_FROM` | E-posta |
| `BACKUP_PASS`, `BACKUP_EMAIL` | Haftalık şifreli yedek maili. Şifre yoksa mail atılmaz |
| `GOOGLE_MAPS_KEY`, `PLACES_DAILY_MAX` | Semt önerisi (Places API). Anahtar yoksa yerel semt listesi kullanılır |
| `TRAFFIC_DAYS` | 5651 trafik kaydı saklama süresi (365–730 gün) |

## Önemli kurallar (kodda uygulananlar)

- **Davetle üyelik.** Ruhsat, kimlik veya belge yüklenmez. Davet kodu 7 gün geçerli, tek kullanımlıktır.
- **Kefil.** Yeni taksiciyi davet eden meslektaşı "Tanıyorum" der; belge istenmez. Kefili olmayan taksici devir ilanı alamaz (`VERIFY_REQUIRED=0` bu şartı kapatır). İlk kaydolan kurucu otomatik doğrulanır; yönetimin davet ettiklerini yönetim doğrular.
- **Devir sebebi zorunlu.** Dört sebep: mola / yemek, acil ihtiyaç, yorgunluk, araç arızası. "Diğer" yoktur. Sebebi yalnızca ilan sahibi ve yönetim görür.
- **Yolcuya göster kartı.** İlanı veren, devralan taksinin plakasını ve ücret kuralını yolcuya gösterir (şikâyet: ALO 153).
- **Katip.** Plakasız üyedir, bir durağa üye olmalıdır. Durak çağrısı önce sırada kafadaki taksiye, 30 sn sonra durağın bütün taksicilerine gider; katip isterse yakındakilere de açar. Katip ilan alamaz, sıraya giremez.
- **Ücret.** Devreden taksici yolcudan ücret almaz; yolcu yalnızca devralan taksinin taksimetresini öder.
- **KVKK.** Açık rıza alınmaz; her işleme sözleşme, hukuki yükümlülük, hayati menfaat veya meşru menfaate dayanır (Aydınlatma Metni §5). Konum izni kayıt şartı değildir.
- **ACİL.** Telefon 112'yi arar, aynı anda yönetime SMS gider.
- **2 saat hareketsizlik.** Çevrimiçi taksici otomatik çevrimdışı olur.
- **Yedek.** Sunucuda son 7 gün; haftada bir şifreli mail (`node tools/yedek-ac.js dosya.ttb "şifre"` ile açılır).

## Yasal metinler

`legal/` klasöründe: Aydınlatma Metni, Kullanım Koşulları, Gizlilik Politikası, Hesap Silme, Künye. Metinler değişince `server.js` içindeki `LEGAL_V` artırılır; kullanıcılardan yeniden onay istenir.

## Eski sürüm

İlk "Köprü Transfer" sürümü (yolcu eşleştirme, tutar kontrolü, belge yükleme) bu koddan çıkarıldı. Kayıt için GitHub'da `arsiv/kopru-transfer-eski-surum` dalında duruyor; kullanılmıyor.
