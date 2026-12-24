# Selaras

Edit foto dengan preset bergaya film dan susun feed Instagram. Android, iPhone, dan web dari satu kode (Expo + Skia).

- `src/presets.ts`: angka tiap preset. Ubah di sini untuk menyetel warna.
- `src/render.ts`: shader warna, dipakai pratinjau, thumbnail, dan hasil akhir.
- `src/Feed.tsx`, `src/Editor.tsx`: dua layar aplikasi.

Preset adalah racikan sendiri yang meniru karakter film, bukan profil resmi Fujifilm atau Kodak.

```bash
npm install
```

```bash
npx expo start
```

Foto contoh di `assets/samples` berasal dari scikit-image (CC0).
