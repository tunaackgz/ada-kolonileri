# Ada Kolonileri — internetten arkadaşlarla oynama

Oyunun tamamı tek bir dosyada: `index.html`. Ayrı bir sunucu gerekmez. Oyun, odayı kuran kişinin tarayıcısında çalışır. Diğer oyuncular 5 haneli oda koduyla ona doğrudan bağlanır (WebRTC / PeerJS).

## Seçenek A — Dosyayı paylaş (en hızlısı, bilgisayar için)
1. `index.html` dosyasını arkadaşlarına gönder (WhatsApp, e-posta, Drive…).
2. Herkes dosyayı Chrome, Edge ya da Firefox ile açar (çift tıkla).
3. Sen **Oyun kur (online)** dersin; ekrana gelen kodu arkadaşlarına yollarsın.
4. Onlar adlarını yazar, kodu **Oyuna katıl** kutusuna girer.

## Seçenek B — Kalıcı bir link (telefonlar için en rahatı, ücretsiz)
1. github.com'da ücretsiz hesap aç → sağ üstte **+** → **New repository**. Ad: `ada-kolonileri`. **Public** seç → **Create repository**.
2. Açılan sayfada **uploading an existing file** bağlantısına tıkla. `index.html` dosyasını sürükle → **Commit changes**.
3. Depoda **Settings → Pages** bölümüne gir. **Source**: *Deploy from a branch*, **Branch**: `main` / `(root)` → **Save**.
4. 1–2 dakika sonra oyun şu adreste açılır: `https://tunaackgz.github.io/ada-kolonileri/`
   Bu linki arkadaşlarına gönder; telefondan da açılır.
5. Oyunu güncellemek istediğinde aynı yere yeni `index.html` dosyasını yükle.

## Oyun sırasında bilinmesi gerekenler
- **Kurucunun sekmesi açık kalmalı.** Oyun onun tarayıcısında dönüyor. Kapanırsa oyun kayıtlı kalır: ana menüdeki **Kayıtlı oyunu sürdür** ile aynı kodla yeniden açılır ve arkadaşların tekrar katılır.
- Bir arkadaşın bağlantısı koparsa aynı kodla geri girer, kendi koltuğuna oturur. Uzun süre gelmezse kurucu, oyuncu panelindeki **Bota devret** ile onun yerine bot oynatabilir. Arkadaş geri gelince koltuğu yine kendisi devralır.
- Kurucu lobide oyuncu sayısını (2–8), boş koltuklara bot konup konmayacağını, haritayı ve kazanma puanını seçer.
- Haritalar oyuncu sayısına göre listelenir: Klasik/Vahşi Ada (2–4), Geniş Ada/Vahşi Kıta (4–6), Büyük Kıta (5–8), Dev Kıta/Vahşi Dev Kıta (6–8). "Vahşi" haritaların şekli her oyunda değişir; 🎲 düğmesi haritayı yeniden karıştırır.
- Renkler: lobide her koltuğun solundaki renk kutusuna tıklayarak renk seçilir. Herkes kendi rengini seçer; kurucu botların rengini de değiştirebilir.
- Takımada haritaları: ⛵ gemiler (🌲🐑) deniz kenarlarına konur; yol ile gemi ancak bir köy/şehirde birleşir. Kurulum ana adada yapılır, başka bir adaya kurulan ilk köy +2 puan verir. Varsayılan hedef 12 puandır.
- Başlangıç: herkes sıra zarı atar; en yüksek atan ilk yerleşir (beraberlikte tekrar atılır).
- Zarlar: iki zar birbirinden bağımsız atılır; her yüzün olasılığı tam 1/6'dır. Sayıyı tarayıcının kriptografik rastgele sayı üreticisi verir. Zarları yalnız kurucunun tarayıcısı atar; kimse sonucu etkileyemez. Zar tepsisi sol üst köşede hep durur ve son atılan zarlar orada kalır. Atınca deri kupa çalkalanır, zarları keçeye döker, zarlar yuvarlanıp durur (~3,5 sn); tepsiye tıklayınca zar geçmişi açılır. Zarlar durana kadar hiçbir şey belli olmaz: sayı parlamaz, kayıt ve kartlar güncellenmez, düğmeler bekler.
- Liman takası: 2:1 ya da 3:1 limanında takas yapınca o limanın teknesi verdiğin kaynakla dolar, istediğin kaynağı üreten en yakın araziye gider ve onunla döner (yaklaşık 3,5 sn). Bankayla 4:1 takasta tekne kalkmaz.
- Zar geçmişi: soldaki zar tepsisine tıkla ya da Olaylar panelindeki “Zarlar” sekmesini aç; son turdaki zarlar ve kimin ne kazandığı orada.
- Takımadalarda ek kurallar: 🏴‍☠️ korsan (7/şövalyede hırsız yerine denize taşınır, yanındaki gemilerden kart çalar ve oraya gemi koydurmaz), ⛵↔ gemi taşıma (turda bir kez, açık rotanın ucundaki gemi), ✨ altın nehri (istediğin kaynağı üretir).
- Ses: uzaktan bakarken yalnız deniz ve rüzgâr duyulur. Yakınlaşınca ekranın tam ortasındaki arazinin sesi belirgin biçimde öne çıkar (saman hışırtısı ve tırpan, kuşlar ve balta, maden kazması, tuğla çekici, koyun meleme). Üst çubuktaki 🔊 düğmesi tüm sesi açıp kapatır (tarayıcı sesi ilk tıklamadan sonra başlatır).
- Grafik: ana menüde ve oyun içi **Menü**'de **Düşük / Orta / Yüksek** seçilir. Oyun **Düşük** ile başlar. Bilgisayarın kaldırıyorsa Orta'yı dene. Yüksek; ortam gölgesi, alan derinliği, parlama, kamp ateşi ışığı ve daha sık bitki örtüsü açar. Tepeler, yunus/martı/geyik ve kaynak arabaları Orta ve Yüksek'te görünür. Seçim tarayıcıda hatırlanır.
- Günün saati: Menü'de **🔄 Döngü / Sabah / Öğle / Akşamüstü / Gece**. Varsayılan Döngü'dür: gerçek zamanlıdır, bir gün–gece yaklaşık 15 dakika sürer (oyun sabah başlar; gece yaklaşık 4 dakika). Gece dolunay ışığı vardır; kamerayı yatırınca ufukta dolunay görünür. Hazır saatlerden birini seçersen ışık orada sabit kalır.
- 📷 Fotoğraf modu: üst çubuktaki 📷 ile arayüz gizlenir. Alttaki hazır saat düğmeleri ya da kaydırıcıyla seçtiğin saat, Esc ile çıktıktan sonra da sabit kalır.
- Oyun başında kamera adanın üstünden süzülerek gelir; fareyle tutarsan hemen durur.
- Kamera: sürükle = döndür, sağ tık veya iki parmak = kaydır, tekerlek veya iki parmakla sıkıştır = yakınlaş. 🎯 kamerayı sıfırlar.
- Bağlantı kurulmazsa: kod doğru mu, kurucunun sekmesi açık mı, kontrol et. Bazı şirket ağları bu tür doğrudan bağlantıları engelleyebilir. Ev interneti ya da mobil veriyle dene.
- Oyunun açılması için internet gerekir. 3D kütüphanesi, yazı tipleri ve bağlantı servisi internetten yüklenir.
