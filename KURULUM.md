# ÖZSOY KUYUMCULUK – Canlı Altın Fiyat Sitesi: Kurulum Kılavuzu

## Hasfiyat API bağlantısı (öncelikli fiyat kaynağı)
Bu sürüm önce Hasfiyat API'sini dener: `https://api.hasfiyat.com/api/prices?source=harem`. İstek `Authorization: Bearer ...` başlığıyla yapılır; API anahtarı yalnızca Netlify sunucu fonksiyonunda okunur ve tarayıcıya gönderilmez. Hasfiyat çalışmazsa eski Harem bağlantısı, o da çalışmazsa yönetici panelinde yedek açık ise ons × TCMB dolar hesabı devreye girer.

### Hasfiyat anahtarını Netlify'a ekleme
1. Hasfiyat panelinden yeni API anahtarı oluşturun. Sohbette veya ekran görüntüsünde anahtarı paylaşmayın. Daha önce mesajda açık görünen anahtarı iptal edip yenisini kullanın.
2. Netlify hesabında sitenizi açın.
3. **Site configuration → Environment variables** (bazı arayüzlerde **Project configuration → Environment variables**) bölümüne girin.
4. **Add a variable** seçin. Key alanına `HASFIYAT_API_KEY`, Value alanına yeni Hasfiyat anahtarını yapıştırın. Scope/Values seçeneği çıkarsa tüm deploy context'lerinde kullanılmasına izin verin.
5. Kaydedin. Ardından **Deploys → Trigger deploy → Deploy site** ile yeniden yayınlayın. Sadece değişkeni kaydetmek çalışan fonksiyonlara otomatik olarak yansımayabilir.
6. Yayın tamamlanınca `/admin` adresine girin. Üstte **“Hasfiyat API bağlantısı çalışıyor. Kaynak: Harem.”** yazısını görmelisiniz.
7. Müşteri ekranını ve `/tv` adresini açıp alış/satışların geldiğini kontrol edin. İki ekran da aynı `/api/prices` fonksiyonundan veri alır.

**Güvenlik:** `HASFIYAT_API_KEY` değerini `public` klasörüne, `app.js`, `ticker.js`, `tv.js` dosyalarına veya GitHub deposuna yazmayın. `.env` dosyasını GitHub'a yüklemeyin. API anahtarını sadece Netlify Environment Variables içinde tutun.

### Ürün eşleştirmesi
Hasfiyat yanıtındaki `title`, `buy`, `sell` alanları sunucuda okunur. Sistem Gram, Has/24 Ayar, 22/14 Ayar, çeyrek, yarım, tam, Ata, Cumhuriyet, Ata 5'li ve Gremse isimlerini tanımaya çalışır. Tanınmayan ürünler yönetici panelindeki **Fiyat kaynağı** listesindeki `HF_...` anahtarlarıyla görünür; ilgili ürüne doğru kaynağı seçip **Kaydet**'e basabilirsiniz. Hasfiyat hesabı gerçek veride denenmeden, otomatik isim eşleştirmelerinin tüm ürünlerde doğru olduğu varsayılmamalıdır.

---

## Önemli not (lütfen okuyun)
Harem Altın'ın ana sayfasındaki fiyatlar sayfa açıldıktan sonra JavaScript ile yüklenir. Bu projedeki sunucu fonksiyonu, Harem Altın'ın kendi sayfasının kullandığı veri adresini çağırır:

`POST https://www.haremaltin.com/dashboard/ajax/doviz` (form verisi: `dil_kodu=tr`)

Bu adres, Harem Altın verisini çeken açık kaynak bir projenin kodunda (2024) belgelenmiş biçimdir. Proje teslim edilirken geliştirme ortamının internet erişimi kapalı olduğu için **bu adres canlı olarak test EDİLEMEDİ**. Testler, Harem'in bilinen yanıt biçimini taklit eden sahte bir sunucuyla yapıldı. Yayına aldıktan sonra **yönetici panelini açın**: üstteki satır "Hasfiyat API bağlantısı çalışıyor (veya yedek Harem bağlantısı)" yazıyorsa her şey tamamdır. Hata yazıyorsa aşağıdaki "Sorun giderme" bölümüne bakın.

Ayrıca Harem Altın verisini ticari sitenizde göstermek için Harem Altın'ın kullanım şartlarını kontrol etmenizi, gerekirse onlardan resmi veri erişimi istemenizi öneririm.

## Proje yapısı
```
public/            müşteri ekranı (index.html) ve yönetici paneli (admin.html)
netlify/functions/ sunucu tarafı: prices, admin-login, admin-config, _lib
netlify.toml       Netlify ayarları
test/run-tests.mjs otomatik testler (npm test)
```

## Yayınlama (GitHub ile – önerilen)
> Not: Netlify'a klasörü sürükle-bırak yapmak Functions'ı çalıştırmaz. GitHub veya Netlify CLI kullanın.

1. github.com'da ücretsiz hesap açın, yeni bir **private** depo oluşturun ve bu klasörün içeriğini yükleyin.
2. app.netlify.com → **Add new site → Import an existing project** → GitHub'ı seçip depoyu bağlayın.
3. Ayarları değiştirmeyin (netlify.toml otomatik okunur) → **Deploy**.
4. **Site configuration → Environment variables** bölümünde iki değişken ekleyin:
   - `ADMIN_PASSWORD` : yönetici şifreniz
   - `SESSION_SECRET` : en az 32 karakterlik rastgele metin (ör. terminalde `openssl rand -hex 32`)
5. **Deploys → Trigger deploy → Deploy site** ile yeniden yayınlayın.
6. `https://siteadresiniz.netlify.app` müşteri ekranı, `/admin` yönetici panelidir.

Kendi alan adınızı **Domain management** bölümünden bağlayabilirsiniz.

### Netlify CLI ile (alternatif)
```
npm install
npx netlify login
npx netlify init        # siteyi oluşturur/bağlar
npx netlify env:set ADMIN_PASSWORD "şifreniz"
npx netlify env:set SESSION_SECRET "uzun-rastgele-metin"
npx netlify deploy --prod
```
Yerelde denemek için: `npx netlify dev` (ortam değişkenlerini `.env` dosyasına yazabilirsiniz; bu dosyayı GitHub'a yüklemeyin).

## Yönetici panelini kullanma
- `/admin` adresine gidin, şifrenizi girin.
- Her ürün için **Alıştan düş (₺)** ve **Satışa ekle (₺)** tutarlarını girin. Örnek: Harem 5.700 / 5.750, makas 30 / 50 → müşteri 5.670 / 5.800 görür. Satırın altında canlı önizleme görünür.
- **Fiyat kaynağı** listesi o ürünün hangi canlı fiyat kaleminden hesaplanacağını belirler (öncelik Hasfiyat, yedek Harem). Varsayılan eşleşmeler: Gram=KULCEALTIN, 22 Ayar=AYAR22, Çeyrek=CEYREK_YENI, Yarım=YARIM_YENI, Tam=TEK_YENI, Ata Altın=ATA_YENI, Cumhuriyet=ATA_ESKI, Has=ALTIN. **Bu eşleşmeleri Harem'in canlı fiyatlarıyla karşılaştırıp gerekirse listeden değiştirin.**
- Ürün ekleme/silme, ↑↓ ile sıralama, "Müşteri ekranında göster" kutusu ve **Kaydet** düğmesi bulunur. Ayarlar Netlify Blobs'ta saklanır; sayfa yenilense veya başka cihazdan girilse de kalır.
- 5 hatalı şifre denemesinden sonra 15 dakika giriş kilitlenir.

## Müşteri ekranı davranışı
Fiyatlar 15 saniyede bir otomatik yenilenir, "Fiyatları yenile" düğmesiyle elle de yenilenir. Veri alınamazsa eski fiyat **gösterilmez**; "Fiyat bağlantısı geçici olarak çalışmıyor" uyarısı çıkar. Makas tutarları yalnızca sunucuda hesaplanır, müşteri Harem'in ham fiyatını görmez.

## Sorun giderme
- **Panelde "Hasfiyat/Harem verisi alınamadı" yazıyor:** Netlify → Functions → `prices` günlüklerine bakın. Hata mesajı nedeni söyler (HTTP kodu, biçim değişikliği vb.).
- **Adres değiştiyse:** tarayıcıda canlipiyasalar.haremaltin.com'u açın, F12 → Network → XHR/Fetch sekmesinde fiyat yenileyen isteği bulun. Yeni adresi `HAREM_ENDPOINT` ortam değişkenine yazın. Yanıt biçimi (`data` → `{KOD: {alis, satis}}`) değiştiyse `netlify/functions/_lib.mjs` içindeki `fetchHarem` fonksiyonunu uyarlayın.
- **Giriş "yapılandırılmamış" diyor:** iki ortam değişkenini ekleyip yeniden yayınladığınızdan emin olun.
- **Testleri çalıştırmak:** `npm install` sonra `npm test`.

## TV ekranı (`/tv`)
- Dükkandaki televizyonda `https://siteadresiniz.netlify.app/tv` adresini açın, **F11** ile tam ekran yapın. 16:9 ekrana göre tasarlandı; imleç ve kaydırma çubuğu gizlidir.
- 9 üründen fazlası varsa her 12 saniyede bir sonraki sayfaya geçer (1/2, 2/2). Fiyatlar 10 saniyede bir yenilenir; sayfa 6 saatte bir kendini yeniler.
- Veri alınamazsa TV'de de eski fiyat gösterilmez, uyarı çıkar.
- TV'ye bağlamak için: HDMI ile küçük bir bilgisayar/mini PC, Chromecast ("sekmeyi yansıt") ya da TV'nin kendi tarayıcısı kullanılabilir. Ekran uyku moduna geçmesin diye TV/bilgisayar güç ayarlarında "ekranı kapatma"yı kapatın.

## Yedek kaynak: ons × dolar hesabı
Hasfiyat ve Harem alınamazsa (yönetici panelindeki kutu işaretliyse) sistem şu hesaba geçer:
**gram has altın = ons altın (USD) × dolar kuru (TL) ÷ 31,1035**
- Ons fiyatı: `https://api.gold-api.com/price/XAU` (ücretsiz, anahtarsız). Adres değişirse `ONS_ENDPOINT` ortam değişkeniyle değiştirin.
- Dolar kuru: TCMB `https://www.tcmb.gov.tr/kurlar/today.xml` (döviz satış kuru). Adres için `TCMB_ENDPOINT`.
- Diğer ürünler saflık ve ağırlıktan hesaplanır: 22 ayar ×0,916; çeyrek 1,75 g, yarım 3,5 g, tam 7 g (×0,916); Cumhuriyet/Ata 7,216 g (×0,916).
- **Sınırlar:** TCMB kuru günde bir kez güncellenir, gün içi dolar hareketi hesaba yansımaz. Sonuç Kapalıçarşı fiyatından sapabilir. Yedek modda alış ve satış aynı değerdir; aradaki fark yalnızca sizin makasınızdan gelir. Müşteri ve TV ekranında "Yaklaşık fiyat" uyarısı görünür.
- Yedek istemiyorsanız yönetici panelinde kutunun işaretini kaldırın; Hasfiyat ve Harem yoksa fiyat gösterilmez.
- Bu iki adresi geliştirme ortamında canlı deneyemedim; panelin en üstündeki durum satırı hangisinin çalıştığını gösterir.

## Güncelleme notları (tasarım yenilemesi)
- Müşteri ekranında **açık/koyu tema** düğmesi var (☀/☾); seçim o cihazda hatırlanır, ilk açılışta cihazın temasına uyar.
- Üstte kayan **kur şeridi**: Dolar, Euro, Sterlin ve (varsa) Ons Altın. Kurlar önce Harem'den, yoksa TCMB'den gelir. Alınamayan kur şeritten çıkar, uydurma değer gösterilmez. Aynı şerit `/tv` ekranında da var.
- Ürün listesi artık **eski/yeni çeyrek, yarım, tam, ata, ata 5'li, gremse**, 14 ayar, 22 ayar hurda ve diğerlerini ayrı ayrı içerir. Cumhuriyet altını = Ata altındır.
- **Önemli:** Daha önce panelde Kaydet'e bastıysanız eski 9 ürünlük liste saklıdır. Panelde **"Varsayılan listeyi yükle"** düğmesine basın, makasları girin ve **Kaydet**'e basın. (Hiç kaydetmediyseniz yeni liste otomatik gelir.)
- Bu güncellemeyi yayınlamak için GitHub'daki dosyaları yeni ZIP'tekilerle değiştirip commit edin.
