# Toko SD IST Imam Syafi'i

Website toko sekolah berbasis **React + TypeScript + Vite** dengan alur wali murid (cek stok per ukuran, panduan ukuran berilustrasi, keranjang lokal, pesan WhatsApp) dan ruang admin **satu guru** (kelola produk, panduan ukuran, media Cloudinary, pembelian, penjualan, pengambilan, pembalikan/retur, laporan laba kotor, ekspor Excel `.xlsx` & PDF, serta cadangan/pemulihan JSON).

Desain visual mengacu pada dokumen final **`Toko SD IST v8.figcraft`** dengan target biaya layanan **Rp0** (Firebase Spark + Cloudinary gratis + Vercel Hobby gratis untuk server penandatanganan unggahan).

---

## 1. Menjalankan Demo Lokal, Build & Pengujian

1. Pasang dependensi (gunakan `npm.cmd` di Windows PowerShell bila ExecutionPolicy aktif):
   ```bash
   npm install
   ```
2. Jalankan website dalam **Mode Demo Lokal** (otomatis aktif selama `.env` belum diisi):
   ```bash
   npm run dev
   ```
   Akses lokal: `http://localhost:5173/`
   - Layar sambutan: `/` → tombol **Jelajahi toko** menuju `/beranda`
   - Login guru demo: `/info-toko` → **Masuk sebagai guru** → tombol masuk demo guru
3. Jalankan server penandatanganan Cloudinary (opsional saat demo lokal, di terminal terpisah):
   ```bash
   npm run dev:server
   ```
4. Build produksi:
   ```bash
   npm run build
   ```
5. Jalankan seluruh pengujian otomatis (server otorisasi, media, paket, keranjang, aturan akses, panduan, pembelian, penjualan, laporan/ekspor, pra-terbit):
   ```bash
   npm test
   ```

---

## 2. Pengaturan Firebase (Paket Spark Gratis)

1. Buat proyek Firebase di [console.firebase.google.com](https://console.firebase.google.com).
2. Aktifkan **Authentication → Sign-in method → Email/Password**, lalu buat **satu akun guru** (jangan aktifkan pendaftaran publik). Catat **User UID** guru tersebut.
3. Aktifkan **Cloud Firestore** (mode produksi).
4. Salin `.env.example` menjadi `.env`, lalu isi konfigurasi Web App:
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
   - `VITE_TEACHER_UID=<UID_GURU>`
   - `VITE_CLOUDINARY_CLOUD_NAME=<CLOUD_NAME>`
   - `VITE_CLOUDINARY_API_KEY=<API_KEY>`
   - `VITE_CLOUDINARY_UPLOAD_PRESET=toko_sd_ist_images`
   - `VITE_MEDIA_SERVER_URL=https://<nama-app>.vercel.app` (setelah server penandatanganan di-deploy)
5. Salin `.firebaserc.example` menjadi `.firebaserc` dan isi `<FIREBASE_PROJECT_ID>`.
6. Buka [firestore.rules](firestore.rules), ganti `'REPLACE_WITH_TEACHER_UID'` dengan **UID guru sebenarnya**.

---

## 3. Pengaturan Cloudinary (Paket Gratis)

1. Buat akun di [cloudinary.com](https://cloudinary.com).
2. Di **Dashboard / Settings → API Keys**, catat:
   - `Cloud Name`
   - `API Key`
   - `API Secret` (**RAHASIA — hanya untuk server, dilarang masuk ke `VITE_*` atau Git!**)
3. Di **Settings → Upload → Upload presets → Add upload preset**:
   - **Upload preset name**: `toko_sd_ist_images`
   - **Signing Mode**: **Signed**
   - **Allowed formats**: `jpg,jpeg,png,webp`
   - Simpan preset.
4. Pantau pemakaian kuota kredit & bandwidth gratis secara berkala di **Cloudinary Console → Reports / Usage**.

---

## 4. Memasang Server Penandatanganan Cloudinary (Vercel Gratis)

Sesuai `PRD.md` bagian 7.2, endpoint penandatanganan dan penghapusan aset berada di luar Firebase Spark (dependensi tambahan gratis):
- `api/cloudinary/sign.ts` — memverifikasi Firebase ID token (RS256 via JWKS publik Firebase) dan kecocokan `ALLOWED_TEACHER_UIDS`, lalu mengeluarkan signature untuk preset `toko_sd_ist_images`.
- `api/cloudinary/delete.ts` — memverifikasi ID token & UID guru, serta memeriksa referensi sebelum menghapus aset permanen.

Langkah deploy ke **Vercel Hobby (Gratis)**:
1. Hubungkan repositori GitHub proyek ini ke Vercel.
2. Masukkan variabel lingkungan server (berdasarkan `server/.env.example`) di **Vercel Project Settings → Environment Variables**:
   - `CLOUDINARY_CLOUD_NAME`
   - `CLOUDINARY_API_KEY`
   - `CLOUDINARY_API_SECRET`
   - `CLOUDINARY_UPLOAD_PRESET=toko_sd_ist_images`
   - `FIREBASE_PROJECT_ID`
   - `ALLOWED_TEACHER_UIDS=<UID_GURU>`
   - `CORS_ORIGIN=http://localhost:5173,https://<project-id>.web.app`
3. Catat URL deployment Vercel, lalu isi `VITE_MEDIA_SERVER_URL` pada `.env` frontend sebelum `npm run build`.

---

## 5. Mengelola Foto, Kategori, Banner, Logo & QRIS

- **Produk** (`/admin/produk` → tab **Foto & Galeri**): unggah, pratinjau, ganti aman (unggah baru berhasil → baru simpan referensi ke Firestore; bila gagal, **foto lama tetap dipertahankan**), urutkan galeri, pilih foto utama, dan lepas foto.
- **Kategori, Banner, Logo, QRIS** (`/admin/pengaturan`): perubahan langsung tersimpan ke Firestore dan tampil tanpa build ulang. QRIS hanya tampil di `/info-toko` dan `/admin/penjualan` bila kotak **QRIS aktif** dicentang.
- **Pustaka Media** (`/admin/media`): menampilkan ukuran berkas (maks. awal 5 MB, JPEG/PNG/WebP), dimensi, dan daftar pemakaian. Penghapusan permanen ditolak jika aset masih direferensikan.

---

## 6. Menguji Otorisasi & Aturan Firestore

1. Pengujian otomatis lokal (memverifikasi `firestore.rules`, fail-closed auth, dan skema):
   ```bash
   npm test
   ```
2. Pengujian langsung dengan **Firebase Emulator** (setelah Java & `firebase-tools` tersedia):
   ```bash
   firebase emulators:start --only auth,firestore
   ```
   Uji tiga peran sesuai PRD bagian 7 & 10:
   - **Pengunjung (tanpa login)**: hanya bisa membaca `products` aktif, `categories`, `banners` aktif, dan `publicSettings`; semua baca koleksi privat & semua penulisan harus `permission-denied`.
   - **Akun lain (login bukan UID guru)**: tetap ditolak saat membaca koleksi privat (`inventory`, `purchases`, `receipts`, `sales`, `movements`, `reversals`, `sizeGuideDrafts`, `mediaAssets`) dan ditolak saat menulis ke semua koleksi.
   - **Akun guru (`ALLOWED_TEACHER_UID`)**: akses penuh baca & tulis sesuai validasi skema dan invariant stok `availableStock == physicalStock - paidUnpicked`.

---

## 7. Cadangan Data (JSON) & Pemulihan

1. **Membuat cadangan**:
   - Buka `/admin/pengaturan` → bagian **6. Cadangan data** → klik **Unduh JSON** (atau lewat `/admin/laporan` → **Unduh Cadangan JSON**).
   - Berkas `cadangan-toko-sd-ist-YYYY-MM-DD.json` berisi `schemaVersion: 1`, `timezone: "Asia/Jakarta"`, dan seluruh koleksi toko (`products`, `categories`, `banners`, `settings`, `inventory`, `movements`, `purchases`, `receipts`, `sales`, `reversals`).
   - Simpan cadangan di lokasi privat (jangan commit ke Git).
2. **Memulihkan data (uji terlebih dahulu pada proyek/lingkungan terpisah)**:
   - Buka `/admin/pengaturan` atau `/admin/laporan` → klik **Pulihkan JSON**.
   - Pilih berkas cadangan; aplikasi memvalidasi sintaks JSON, `schemaVersion`, dan kelengkapan koleksi sebelum memperbarui state/Firestore.

---

## 8. Penerbitan Firebase Hosting & Aturan Firestore

1. Pastikan `.env` sudah terisi konfigurasi produksi dan `REPLACE_WITH_TEACHER_UID` di `firestore.rules` sudah diganti.
2. Build produksi:
   ```bash
   npm run build
   ```
3. Deploy aturan Firestore, indeks, dan Hosting sekaligus:
   ```bash
   firebase deploy --only firestore:rules,firestore:indexes,hosting
   ```
   Konfigurasi [firebase.json](firebase.json) sudah mengatur:
   - `hosting.public`: `dist`
   - Rewrite SPA: `** → /index.html` (akses langsung ke `/produk/:id`, `/admin/laporan`, dll. tetap jalan saat refresh)
   - Header cache: `/assets/**` di-cache immutable 1 tahun, `index.html` `no-cache`.

---

## 9. Daftar Data Nyata, Integrasi & Pengujian yang Masih Diperlukan Sebelum Terbit

### Data nyata sekolah yang masih perlu diisi guru
- Logo resmi sekolah & foto asli seluruh produk (seragam per hari, olahraga, Pramuka Putri, jilbab, tas, songkok, buku).
- Jadwal pemakaian resmi seragam per hari (Senin–Selasa, Rabu–Kamis, Jumat–Sabtu) untuk seluruh kelas.
- Harga modal, harga jual, dan stok awal nyata tiap varian (termasuk harga paket **Pramuka Putri 1 set** bersama penjahit dan harga **Jilbab Putri** per ukuran).
- Tabel panduan ukuran resmi (cm) hasil konfirmasi penjahit (saat ini masih data demo berlabel).
- Nomor WhatsApp resmi toko (format `628...`), alamat sekolah, jam layanan pengambilan, nomor rekening transfer resmi, dan gambar QRIS (bila diaktifkan).

### Integrasi yang belum terpasang (saat ini Mode Demo Lokal)
- Berkas `.env` (kredensial Firebase & konfigurasi publik Cloudinary).
- Berkas `.firebaserc` (Project ID Firebase) dan penggantian `'REPLACE_WITH_TEACHER_UID'` di `firestore.rules`.
- Berkas `server/.env` & deployment Vercel (`api/cloudinary/sign.ts`, `api/cloudinary/delete.ts`).

### Pengujian yang belum dapat dijalankan tanpa akun/kredensial nyata
- Login Firebase Authentication email/kata sandi langsung ke proyek produksi dan uji penolakan akun non-guru di Firestore Emulator / proyek uji.
- Unggah & penggantian foto nyata dari HP ke preset signed Cloudinary `toko_sd_ist_images`, termasuk uji token kedaluwarsa, file > 5 MB, dan kegagalan unggah jaringan nyata.
- Uji pemulihan JSON langsung ke proyek Firestore uji terpisah (baru terverifikasi roundtrip lokal & unit test).
- Uji buka WhatsApp langsung dari HP wali murid dengan nomor resmi sekolah setelah Hosting diterbitkan.
- Uji pembukaan file ekspor `.xlsx` di Microsoft Excel / LibreOffice / Google Sheets dan `.pdf` di pembaca PDF perangkat guru setelah transaksi nyata pertama.
