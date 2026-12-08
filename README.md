# Ada Kolonileri

Tarayıcıda çalışan, 3 boyutlu, Catan tarzı bir ada kolonileri oyunu. Arkadaşlarınla internetten oda koduyla (2–8 kişi) ya da botlara karşı oynanır. Kurulum gerektirmez; oyunun tamamı tek bir `index.html` dosyasıdır.

**Oyna:** https://tunaackgz.github.io/ada-kolonileri/

## Nasıl oynanır
1. Linki aç, adını yaz.
2. **Oyun kur (online)** → oyuncu sayısını, botları, haritayı ve hedef puanı seç → ekrandaki 5 haneli kodu arkadaşlarına gönder.
3. Arkadaşların aynı linki açıp kodu **Oyuna katıl** kutusuna girer.
4. Tek başına denemek için **Botlarla oyna**.

Kuralların, harita seçeneklerinin, grafik/ses ayarlarının ayrıntısı: [KURULUM.md](KURULUM.md)

## Özellikler
- 2–8 oyuncu, botlar, oyuncu sayısına göre 10 harita (klasik, vahşi, büyük kıta, takımadalar)
- Denizciler kuralları: gemiler, korsan, gemi taşıma, Altın Nehri
- Gerçek zamanlı gün–gece döngüsü, dolunay, bölgeye göre değişen ortam sesleri
- Kupadan dökülen 3D zarlar, kaynak taşıyan arabalar ve liman tekneleri
- Düşük / Orta / Yüksek grafik kalitesi, 📷 fotoğraf modu

## Klasör yapısı
| Yol | Ne işe yarar |
|---|---|
| `index.html` | Oyunun kendisi (GitHub Pages bunu yayınlar) |
| `KURULUM.md` | Oynanış ve ayarlar rehberi |
| `kaynak/src/` | Okunabilir kaynak kodu: kurallar (`engine.js`), botlar, ağ, 3D çizim, arayüz |
| `kaynak/build.py` | Kaynakları tek `index.html` dosyasında birleştirir: `cd kaynak && python3 build.py` |

Teknik: three.js (3D), PeerJS/WebRTC (eşler arası bağlantı, sunucu yok), Web Audio (sentezlenmiş sesler).
