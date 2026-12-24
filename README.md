# Selaras

Edit foto dan Reels dengan preset bergaya film, lalu susun feed Instagram. Android, iPhone, dan web dari satu kode (Expo + Skia).

- `src/presets.ts`: angka tiap preset. Ubah di sini untuk menyetel warna.
- `src/render.ts`: shader warna, dipakai pratinjau, thumbnail, dan hasil akhir.
- `src/Feed.tsx`, `src/Editor.tsx`, `src/ReelEditor.tsx`: tiga layar aplikasi.
- `modules/selaras-video`: potong, warnai, dan ekspor video MP4 1080x1920 (Android dan iPhone), serta pemutar pratinjau Android.
- `app.config.js`: pengaturan khusus Android dan web. Build web dengan `npm run build:web`.

Preset adalah racikan sendiri yang meniru karakter film, bukan profil resmi Fujifilm atau Kodak.

```bash
npm install
```

```bash
npx expo start
```

Foto contoh di `assets/samples` berasal dari scikit-image (CC0).
