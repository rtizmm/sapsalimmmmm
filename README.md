# Balım için 🍯

Nazlı'nın 15. doğum günü sitesi.

## Düzenleme
Sadece `data.js` dosyasını düzenle: mektup, sevme sebepleri, anılar, fotoğraflar.

- **Şarkı:** `assets/sarki.mp3` adıyla koy.
- **Fotoğraflar:** `assets/foto/` klasörüne koy, `data.js` içindeki `fotolar` listesine ekle:
  `{ src: "assets/foto/1.jpg", not: "İlk fotoğrafımız" },`
- Önizleme için `index.html` dosyasına çift tıkla.

## GitHub Pages ile yayına alma
1. github.com → **New repository** → ad: `balim` → Public → Create.
2. Açılan sayfada **uploading an existing file** linkine tıkla.
3. Bu klasördeki her şeyi (index.html, style.css, script.js, data.js, assets) sürükleyip bırak → **Commit changes**.
4. Repo → **Settings → Pages** → Source: *Deploy from a branch*, Branch: `main` / `(root)` → Save.
5. 1-2 dakika sonra site şurada: `https://KULLANICI_ADIN.github.io/balim/`

Sonradan değişiklik yapınca aynı şekilde dosyayı tekrar yükle; site birkaç dakikada güncellenir.

> Mikrofonla mum üfleme sadece https üzerinde (yani GitHub Pages'te) çalışır. Bilgisayarda dosyayı açınca mumlara dokunarak söndürebilirsin.
