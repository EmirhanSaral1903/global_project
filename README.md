# 🌍 Interactive Globe

Ülke verileri, canlı uydu takibi ve yer bilimi katmanlarını tek bir 3D dünya küresinde birleştiren, tarayıcıda çalışan bir görselleştirme uygulaması.

Backend **FastAPI**, frontend ise build adımı gerektirmeyen saf JavaScript + [globe.gl](https://github.com/vasturiano/globe.gl) ile yazılmıştır.

**🔗 Canlı demo: <https://global-project-xe8r.onrender.com/>**

> Ücretsiz sunucuda çalışır; bir süre ziyaret edilmediyse ilk açılış 30–60 saniye sürebilir.

<!-- Ekran görüntüsü: docs/screenshot.png ekleyip aşağıdaki satırın yorumunu kaldır -->
<!-- ![Ekran görüntüsü](docs/screenshot.png) -->

## Özellikler

### 🗺️ Ülkeler
- Ülkeye tıklayınca bayrak, başkent, nüfus, yüzölçümü, para birimi, diller, saat dilimi ve yerel saat
- **Toplum / Ekonomi / Askeri / Uzay** sekmeleri ve 1985'ten bugüne 13 göstergenin zaman serisi grafikleri (nüfus, GSYH, kişi başı GSYH, enflasyon, işsizlik, yaşam beklentisi, kentleşme, internet, okuryazarlık, CO₂, askeri harcama, askeri/GSYH, silahlı kuvvet personeli)
- Komşu ülkeler arasında tek tıkla geçiş, Türkçe ülke adlarıyla arama
- **Harita boyama:** 18 göstergeden herhangi biri (nüfus, GSYH, enflasyon, işsizlik, yaşam beklentisi, internet kullanımı, CO₂, askeri harcama, uydu sayısı…); üzerine gelince değer ve yılı
- **Yıl kaydırıcısı ve oynatma:** 15 gösterge için haritayı 1985'ten bugüne yıl yıl gösterme; renk aralığı tüm yıllarda sabit, böylece değişim doğrudan görülür
- **Sıralama sekmesi:** ülkenin her göstergede dünyadaki sırası, yüzdelik çubuğu ve bölge medyanıyla karşılaştırma

### 🛰️ Uydular
- CelesTrak TLE verisiyle **SGP4** yörünge yayılımı ve gerçek zamanlı konum
- ISS, Türksat, Göktürk, İMECE, GNSS takımyıldızları (GPS, GLONASS, Galileo, BeiDou) ve yer gözlem uyduları (Sentinel, Landsat, SPOT…)
- Yer izleri, kapsama daireleri, EO tarama şeritleri, gündüz/gece sınırı, uydunun gölgede olup olmadığı
- Kapsama birikimi haritası ve zaman hızlandırma (1×, 60×, 600×)
- Kamerayla uydu takibi

### 📡 Yer istasyonu
- Sağ tıkla ya da koordinat girerek istasyon kurma
- 24 saatlik geçiş tahmini, elevation maskesi, **sky plot**
- GNSS için **DOP** (GDOP/PDOP/HDOP/VDOP) hesabı
- **ISS'i çıplak gözle görme:** 5 günlük görünür geçişler. Uydu güneş ışığında, gözlemci karanlıktayken; yön, en yüksek açı, süre ve gölgeden çıkış/giriş bilgisiyle
- Koordinatların UTM ve MGRS karşılıkları

### 🌋 Yer bilimi ve ölçüm
- **Canlı depremler (USGS):** son 24 saat, 7 gün veya 30 gün; büyüklüğe göre boyut, derinliğe göre renk, son 24 saatteki M4.5+ depremler için halka animasyonu
- Tektonik levha sınırları (PB2002) ve seçilen noktada **NNR-MORVEL56** Euler kutbuyla levha hızı
- Fırlatma sahaları
- WGS84 elipsoidi üzerinde **Vincenty** mesafe ve alan ölçümü

### 📊 Veri penceresi
- Ülke, uydu, fırlatma sahası ve **deprem** tabloları; sıralama, arama ve **CSV dışa aktarma**
- **Filtreler:** bölge ve sayısal koşullar (örn. nüfus ≥ 10 mn, yaşam beklentisi ≤ 80); `10 mn`, `1,5 mr`, `2.500` gibi Türkçe yazımlar
- **Sütun seçimi** (tarayıcıda hatırlanır), her sütun başlığından tek tıkla haritada gösterme
- Her değerin yılı ipucu olarak gösterilir; en güncel yıldan 3+ yıl eski değerler soluk renkte
- **Gelir & yaşam grafiği (Gapminder tarzı):** kişi başı GSYH (PPP, sabit 2021 $, logaritmik) – yaşam beklentisi, balon alanı nüfus, renk bölge. 1990'dan bugüne oynatma ve yıl kaydırıcısı, ülkelerin yıllar içindeki izi, bölge filtresi, aramayla vurgulama
- **Deprem istatistikleri:** büyüklük ve derinlik dağılımı, **Gutenberg–Richter** grafiği ve b değeri (Aki en büyük olabilirlik kestirimi)
- Kısayol: `D` aç/kapat, `Esc` kapat

## Kurulum

Gereksinimler: **Python 3.10+** ve modern bir tarayıcı.

```bash
git clone https://github.com/EmirhanSaral1903/global_project.git
cd global_project
pip install -r backend/requirements.txt
```

### Çalıştırma

**Windows:** `baslat.bat` dosyasına çift tıkla. Pencere açmadan çalıştırmak için `baslat-sessiz.vbs` kullanabilirsin.

**Diğer sistemler / elle çalıştırma:**

```bash
cd backend
python -m uvicorn main:app --host 127.0.0.1 --port 8000
```

Ardından tarayıcıda <http://localhost:8000> adresini aç.

> Sunucu açılır açılmaz uydu verisi arka planda CelesTrak'ten çekilir (20–30 sn). Veri önbellekte (`backend/data/tle_cache.json`) tutulur ve 6 saatte bir arka planda yenilenir.

### Veriyi güncellemek (isteğe bağlı)

Statik veriler repoda hazır gelir. Güncellemek istersen:

```bash
cd backend
python seed_data.py    # ülke temel bilgileri -> data/countries.json
python seed_extra.py   # World Bank + Wikidata + CelesTrak SATCAT -> extra_info.json, indicators.json, series.json, space_stats.json
```

Sunucuyu yeniden başlatmaya gerek yoktur; değişen dosyalar otomatik olarak yeniden okunur.

## Yayına alma (Render)

Repoda hazır bir [`render.yaml`](render.yaml) bulunur.

1. [render.com](https://render.com) üzerinde GitHub hesabınla giriş yap.
2. **New → Blueprint** seç ve bu repoyu bağla.
3. Ayarlar dosyadan okunur; **Apply** de.

Her `main` push'unda otomatik olarak yeniden yayınlanır. Ücretsiz planda servis 15 dakika kullanılmazsa uyur; ilk istek 30–60 saniye sürebilir.

## Proje yapısı

```
backend/
  main.py            FastAPI uygulaması ve API uç noktaları
  seed_data.py       Ülke verisini indirir
  seed_extra.py      Ekonomi, askeri, toplum, uzay verilerini ve zaman serilerini üretir
  data/              GeoJSON ve JSON veri dosyaları
frontend/
  index.html, main.js, style.css
  vendor/            globe.gl, satellite.js ve doku görselleri
```

## API

| Uç nokta | Açıklama |
|---|---|
| `GET /api/boundaries` | Ülke sınırları (GeoJSON) |
| `GET /api/countries` | Ülke listesi |
| `GET /api/countries/{iso3}` | Ülke detayı |
| `GET /api/series/{iso3}` | Zaman serileri |
| `GET /api/indicator-series/{gösterge}` | Bir göstergenin tüm ülkelerdeki yıllık serisi (harita yıl kaydırıcısı) |
| `GET /api/gapminder` | Tüm ülkeler için kişi başı GSYH (PPP), yaşam beklentisi ve nüfus serileri |
| `GET /api/table` | Ülke tablosu: tüm sayısal göstergeler ve her birinin yılı |
| `GET /api/satellites` | TLE listesi |
| `GET /api/space-stats` | Uzay istatistikleri ve fırlatma sahaları |
| `GET /api/plate-boundaries` | Levha sınırları (GeoJSON) |
| `GET /api/plate?lat=&lng=` | Noktadaki tektonik levha |

Etkileşimli dokümantasyon: <http://localhost:8000/docs>

## Veri kaynakları ve atıflar

| Veri | Kaynak | Lisans |
|---|---|---|
| Ülke sınırları | [Natural Earth](https://www.naturalearthdata.com/) (1:110m Admin-0) | Kamu malı |
| Ülke temel bilgileri | [countries.dev](https://countries.dev/) | Kaynağın koşulları |
| Ekonomi, askeri, toplum göstergeleri | [World Bank Open Data](https://data.worldbank.org/) | CC BY 4.0 |
| Türkçe ülke adları, uzay verileri | [Wikidata](https://www.wikidata.org/) | CC0 |
| TLE ve uydu kataloğu (SATCAT) | [CelesTrak](https://celestrak.org/) | Kaynağın koşulları |
| Tektonik levhalar | Bird, P. (2003), *An updated digital model of plate boundaries* (PB2002) | Atıfla serbest |
| Levha dönme kutupları | Argus, Gordon & DeMets (2011), NNR-MORVEL56 | Akademik atıf |
| Depremler | [USGS Earthquake Hazards Program](https://earthquake.usgs.gov/earthquakes/feed/) | Kamu malı |
| Dünya dokusu | NASA Blue Marble | Kamu malı |
| 3D küre | [globe.gl](https://github.com/vasturiano/globe.gl) | MIT |
| Yörünge yayılımı | [satellite.js](https://github.com/shashwatak/satellite-js) | MIT |

Göstergeler kaynakların yayımladığı son yıla aittir; bazı ülkelerde veri eksik ya da eski olabilir.

## Lisans

Kod [MIT](LICENSE) lisansıyla dağıtılır. Veri dosyaları kendi kaynaklarının lisanslarına tabidir (yukarıdaki tabloya bak).
