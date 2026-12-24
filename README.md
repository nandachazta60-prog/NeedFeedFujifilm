# KenKa

Edit foto dan Reels dengan preset bergaya film, lalu susun feed Instagram. Android, iPhone, dan web dari satu kode (Expo + Skia).

- `src/presets.ts`: angka tiap preset. Ubah di sini untuk menyetel warna.
- `src/render.ts`: shader warna, dipakai pratinjau, thumbnail, dan hasil akhir.
- `src/edit.ts`: daftar bingkai dan warnanya. Bentuk bingkai digambar di `src/render.ts`.
- `src/Home.tsx`, `src/NavBar.tsx`, `src/Logo.tsx`: beranda, bilah bawah, dan logo.
- `src/Camera.tsx`, `src/cameras.ts`: kamera klasik (preset, flash, cap tanggal, bingkai). Gambarnya di `assets/cameras`, buatan sendiri.
- `src/fonts.ts`: huruf untuk teks di foto dan Reels.
- `src/Templates.tsx`, `src/StreetFilm.tsx`: menu Template dan layar Street Film (foto menjadi siluet lalu mekar ke foto berikutnya).
- `src/street.ts`: pencarian objek, warna, bentuk, dan urutan gerak Street Film. `src/film.ts` dan `src/film.web.ts` membuat videonya.
- `src/Soon.tsx`: halaman Kolase yang isinya menyusul.
- `src/Feed.tsx`, `src/Editor.tsx`, `src/ReelEditor.tsx`: layar edit dan feed.
- `src/Schedule.tsx`, `src/server.ts`: jadwal posting ke Instagram (hanya di aplikasi HP).
- `supabase/`: server yang memposting pada jamnya.
- `modules/selaras-video`: potong, warnai, dan ekspor video MP4 1080x1920 (Android dan iPhone), serta pemutar pratinjau Android.
- ID aplikasi tetap `app.selaras.feed` (nama lama) supaya pembaruan tidak menghapus feed yang sudah ada.
- `app.config.js`: pengaturan khusus Android dan web. Build web dengan `npm run build:web`.

Preset adalah racikan sendiri yang meniru karakter film, bukan profil resmi Fujifilm, Ricoh, Canon, Kodak, atau merek lain.

```bash
npm install
```

```bash
npx expo start
```

## Posting terjadwal

Perlu akun Instagram Kreator atau Bisnis dan satu proyek Supabase.

1. Jalankan `supabase/migrations`, lalu pasang fungsi `supabase/functions/jadwal` dengan verifikasi JWT dimatikan (fungsi memeriksa kodenya sendiri).
2. Simpan alamat fungsi di Vault dengan nama `alamat_server` (contoh perintahnya ada di akhir migrasi kedua).
3. Isi dua rahasia Edge Function: `KODE_AKSES` (buatan sendiri, minimal 12 karakter) dan `IG_TOKEN` (kunci dari dasbor aplikasi Meta dengan izin `instagram_business_basic` dan `instagram_business_content_publish`). Server memperpanjang kunci Instagram sendiri.
4. Untuk mengisi alamat server otomatis di aplikasi, tulis `EXPO_PUBLIC_SELARAS_SERVER=` di `.env.local` sebelum membangun. File itu tidak ikut ke Git.

Jangan pernah menaruh kunci atau kode di repo ini.

Foto contoh di `assets/samples` berasal dari scikit-image (CC0).

Pemotong objek memakai model U-2-Net kecil (`u2netp.onnx`, Apache-2.0, Xuebin Qin dkk.) dengan ONNX Runtime (MIT). Semuanya berjalan di perangkat, foto tidak dikirim ke mana pun. Di iPhone template ini belum tersedia.
