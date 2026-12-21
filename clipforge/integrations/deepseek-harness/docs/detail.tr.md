![Türkçe](banner.tr.jpg)

Bir ürün bağlantısını veya birkaç ürün görselini kısa bir satış videosuna dönüştüren bir DeepSeek Harness eklentisi. Çıkış 720P olup, 56 dil ve isteğe bağlı altyazılıdır.

## Beş mod

|  Mod  |  Ne yapar  |  Uzunluk  |
| --- | --- | --- |
|  Konuşan kafa  |  Sunum yapan kişi ürünü tutar ve yerel dudak senkronizasyonu ile ürünün satış noktalarını açıklar  |  15–30 sn  |
|  Moda  |  Sokak tarzı moda çerçeveleme ve maddi yakın çekimler, anlatım yok  |  6–30 sn  |
|  Yeniden Yapım  |  Referans videonun sahnesini, ışıklandırmasını ve kamera çalışmasını yeni bir ürün ve sunucuyla yeniden çeker  |  6–120 sn  |
|  Geçiş gösterisi  |  Mevcut 2-9 klibi geçişlerle birlikte tek bir videoda düzenler; hiçbir nesil modeli çağrılmadı  |  Klip başına 2–10 sn  |
|  Web tanıtımı  |  Herkese açık bir web sayfasının özelliklerini ve görsel stilini analiz eder, kaynağı sınıflandırıp bir özet oluşturur, ekran görüntüsü ile marka varlıklarını toplar, 3 yaratıcı konseptten 1'ini seçer, zamanlı bir storyboard yazar ve ardından bir tanıtım videosu üretir  |  6–30 sn  |

Her modun bitmiş örnekleri bu sayfanın alt kısmındaki vitrinde yer almaktadır. Oynatmak için işaretçiyi bir klibin üzerine getirin.

## Düzenlemek

1. Harness'da Eklentiler sayfasını açın ve Eklenti ekle'ye tıklayın.
2. Paket adresini girin ve onaylayın: `https://github.com/GZ-AI-Native-Dev/dsh-commerce-plugin/releases/latest/download/dsh-commerce-plugin-universal.tgz`.

Paket yalnızca eklenti kodunu ve bildirimini taşır; FFmpeg ve ilk kullanımda görüntü bileşenleri mevcut sistem için indirilir (yaklaşık 47–66 MB, sağlama toplamı doğrulanır ve daha sonra önbelleğe alınır). Manuel adıma gerek yoktur.

## Komut satırından yükleme

Eklenti kaynağından en yeni sürümü paket adına göre yükleyin:

```sh
dsh plugin --profile web add dsh-clipforge-commerce@latest --registry https://spicy-cc-us.oss-us-west-1.aliyuncs.com/plugins/registry
```

## Güncelleme

- **Harness'da**: Eklentiler sayfasında bu eklentinin detay sayfasını açın ve alttaki Sürüm bölümünde Güncelle'ye tıklayın.
- **Komut satırından**: en yeni sürüme geçmek için install komutunu tekrar çalıştırın:

```sh
dsh plugin --profile web add dsh-clipforge-commerce@latest --registry https://spicy-cc-us.oss-us-west-1.aliyuncs.com/plugins/registry
```

İndirilenleri güncellemek ilk önce yeni paketi doğrular ve eklenti bu arada çalışmaya devam eder. Güncellemek için aynı paket adresini tekrar eklemeyin: bazı Harness sürümleri daha sonra bağımlılık değişikliğinin hangi paketin yüklü olduğunu anlayamadıklarını bildirir. Bu mesajı görürseniz bu eklentiyi kaldırıp tekrar ekleyin veya yukarıdaki Güncelle düğmesini kullanın.

## Kullanmak

1. Soldaki Ticari Reklamlar panelinde modu, dili, sunum yapan kişinin cinsiyetini, uzunluğunu ve altyazıları seçin.
2. Konuşmada bir ürün bağlantısı verin veya ürün resimlerini ve sunum yapan kişinin referans resmini yükleyin.
3. Ücretli her adımdan önce (resim veya video oluşturma), eklenti modeli, amacı ve maliyeti listeler ve yalnızca siz onayladıktan sonra çalışır.

İlerleme sağdaki Üretim panelinde gösterilir. Tamamlanan video ve kalite raporu görüşmede iletilir. Arka plan müziği ve altyazılar varsayılan olarak kapalıdır.

## Yapılandırma

Ticari Reklamlar panelindeki modelleri ve uç noktaları doldurun veya bunları yerel `.env` dosyasına yazın (`CLIPFORGE_ENV_FILE` yolunu seçer). Model adları, uç noktalar ve parametrelerin tümü özelleştirilebilir ve tek bir sağlayıcıya bağlı değildir. Anahtarlar bu makinede kalır ve hiçbir zaman eklentiyle birlikte gönderilmez. Arayüz 17 ortak dili destekler (Basitleştirilmiş Çince, Geleneksel Çince, İngilizce, Japonca, Korece, İspanyolca, Fransızca, Almanca, Portekizce, Rusça, İtalyanca, Arapça, Hintçe, Tayca, Vietnamca, Endonezce ve Türkçe), varsayılan olarak Harness yerel ayarını izler ve paneldeki Arayüz dili altında manuel olarak değiştirilebilir. Eklenti ayrıntı sayfası da seçilen arayüz dilini takip eder.

|  Amaç  |  Panel alanları/ortam öneki  |
| --- | --- |
|  Senaryolar, inceleme, analiz  |  `llm*` / `CLIPFORGE_LLM_*`  |
|  Resim çevirisi  |  `CLIPFORGE_TRANSLATION_*`  |
|  Referans görüntü iyileştirme  |  `CLIPFORGE_IMAGE_*`  |
|  Video  |  `CLIPFORGE_VIDEO_*`  |

Gereksinimler: Node 22 veya daha yeni; Windows x64, macOS (Intel / Apple silikon), Linux x64 / arm64.
