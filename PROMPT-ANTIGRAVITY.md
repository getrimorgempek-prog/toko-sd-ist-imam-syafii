# Prompt Antigravity untuk Toko SD IST Imam Syafi'i

Buka folder proyek yang berisi PRD.md dan Toko SD IST v8.figcraft. Kirim pesan pembuka sekali, lalu kirim satu tahap setiap kali. Periksa hasil lewat alamat lokal yang diberikan.

## Pesan pembuka

> Lanjutkan proyek React yang ada. Baca PRD.md versi 2.1 dan gunakan Toko SD IST v8.figcraft sebagai desain final. Ikuti pemetaan frame di bagian 3 PRD. Jika format FigCraft tidak bisa dibuka, gunakan ekspor frame terkait dan sebutkan aset spesifik yang masih kurang. Periksa kode dan aset yang tersedia sebelum mengubahnya. Pertahankan palet, foto, logo, teks, proporsi, dan navigasi seperti frame final. Terapkan keputusan tambahan tentang tombol olahraga dan paket Pramuka dengan gaya komponen V8.
>
> Pada setiap tahap, baca PRD dan keputusan pemilik terlebih dahulu. Jika masih ada hal yang kurang jelas dan jawabannya akan mengubah pengalaman wali murid, harga, isi paket, stok, atau laporan, tanyakan kepada saya sebelum menetapkan perilakunya. Sebutkan layar yang terdampak dan berikan pilihan konkret. Lanjutkan bagian lain yang sudah jelas. Gunakan data demo berlabel untuk informasi operasional yang belum diisi. Catat jawaban baru di PRD.
>
> Kerjakan tahap yang saya kirim. Jalankan website, uji alurnya dari tombol yang digunakan pengguna, dan bandingkan screenshot pada lebar 390 piksel dengan frame yang sesuai. Laporkan alamat lokal, cara mencoba, hasil uji, perbedaan yang masih terlihat, dan konfigurasi yang belum tersedia.

## Tahap 1 — Sambutan

> Implementasikan layar pembuka pada /. Setiap membuka alamat utama, tampilkan foto penuh, logo, nama toko, kalimat sambutan sesuai frame dan tombol Jelajahi toko. Tombol menuju /beranda. Uji membuka alamat utama dua kali dan kembali ke Beranda melalui navigasi toko. Pertahankan tautan langsung ke detail produk dan login guru.

## Tahap 2 — Beranda

> Bangun /beranda dari frame Beranda V8. Pasang banner, salam, tombol Lihat Produk, tiga kartu informasi pembelian, serta Pilihan sekolah. Gunakan foto dan logo dari desain untuk demo, lalu tampilkan aset terbitan admin bila tersedia. Uji bahwa Lihat Produk membuka katalog dan kartu unggulan membuka detail barang yang tepat.

## Tahap 3 — Menu Produk

> Pada /katalog tampilkan pencarian dan kartu Seragam, Tas, Songkok dan Buku dengan foto memenuhi kartu, gradasi kiri, judul dan deskripsi. Seluruh kartu dapat ditekan. Klik Seragam membuka koleksi seragam. Pencarian “rok” menemukan produk terkait.

## Tahap 4 — Daftar seragam dan olahraga

> Gunakan frame daftar Seragam dengan dua kolom, badge, harga dan stok. Gabungkan pilihan Senin–Selasa, Rabu–Kamis, Jumat–Sabtu dengan Semua, Putra, Putri. Jadwal berlaku untuk seluruh kelas. Sediakan tombol tersendiri bertuliskan Seragam olahraga yang membuka koleksi olahraga. Pertahankan filter gender dan tampilkan barang Umum yang sesuai. Uji Atur ulang, daftar kosong, barang habis dan posisi filter setelah kembali dari detail.

## Tahap 5 — Detail dan panduan ukuran

> Terapkan frame detail dengan foto penuh, tombol kembali, panel krem, harga, stok per ukuran, jumlah dan Tambah ke keranjang. Hubungkan panduan Putra, Putri, jilbab, rok serta set sesuai produk. Hanya tampilkan tabel yang diterbitkan guru. Menutup panduan mempertahankan pilihan. Uji perpindahan ukuran ketika stok dan harga varian berbeda.

## Tahap 6 — Paket Pramuka dan jilbab satuan

> Pramuka Putri wajib satu paket. Buat dua pilihan terpisah untuk ukuran atasan dan ukuran rok. Tampilkan ringkasan seperti “1 paket · Atasan M · Rok L”. Tambah ke keranjang hanya jika kedua ukuran dipilih dan tersedia. Jika stok atasan M ada 3 dan rok L ada 1, maksimal 1 paket. Mengubah jumlah atau menghapus dari keranjang berlaku untuk satu paket lengkap. Jilbab dapat dibeli sendiri. Tanyakan cara menentukan harga jika kombinasinya belum ditetapkan. Uji juga dua paket dengan kombinasi berbeda yang memakai varian atasan yang sama agar totalnya tidak melampaui stok.

## Tahap 7 — Keranjang, WA dan info toko

> Pertahankan keranjang saat halaman dimuat ulang. Tampilkan harga, ukuran, jumlah, subtotal, estimasi total dan pengambilan di sekolah. Periksa ulang stok serta harga sebelum membuka WA. Sertakan kedua ukuran Pramuka dalam pesan. Membuka WA tidak mengurangi stok. Bangun Info toko dengan jam, alamat, metode bayar aktif, kontak dan akses Masuk sebagai guru. Uji satu pesanan dari halaman awal sampai pratinjau pesan.

## Tahap 8 — Login dan akses guru

> Hubungkan login email dan kata sandi ke Firebase Authentication. Batasi data internal dan perubahan Firestore ke UID guru. Uji pengunjung, akun lain dan guru. Tampilkan navigasi guru ke Ringkasan, Produk, Pembelian, Penjualan, Laporan dan Pengaturan. Sediakan keadaan kosong untuk toko baru.

## Tahap 9 — Produk, panduan, foto dan banner

> Lengkapi editor guru untuk produk, kategori, jadwal, penanda olahraga, gender, varian, komponen paket, harga, stok awal dan koreksi beralasan. Sediakan editor panduan kosong dengan simpan draf, pratinjau, terbitkan, dan sembunyikan. Terapkan fitur media Cloudinary sesuai bagian 7 PRD, termasuk pilihan foto utama, urutan galeri, foto kategori, banner, logo, produk unggulan dan QRIS. Verifikasi UID guru di server. Coba ganti satu foto hingga terlihat di katalog tanpa build ulang. Jika unggah gagal, foto lama tetap tersedia.

## Tahap 10 — Pembelian dan penerimaan

> Bangun halaman Pembelian dari penjahit. Pisahkan jumlah dipesan, diterima dan sisa per varian. Penerimaan 12 dari pesanan 20 menambah stok 12. Saat 8 sisanya tiba, tambah 8. Catat modal rata-rata tertimbang setiap penerimaan dan cegah pencatatan ganda.

## Tahap 11 — Penjualan dan pengambilan

> Catat pesanan WA serta transaksi di sekolah. Saat guru mengonfirmasi lunas, kurangi stok tersedia. Saat diambil, kurangi stok fisik sekali. Proses semua komponen paket bersama dalam transaksi database. Jika satu komponen habis, batalkan seluruh perubahan. Uji bayar saat ambil, bayar lebih dulu, klik ganda, pembatalan dan retur. QRIS aktif hanya jika sudah tersedia.

## Tahap 12 — Ringkasan, laporan dan pengaturan

> Isi dashboard dengan data transaksi aktual. Tampilkan omzet, laba kotor, pembelian, stok menipis dan barang menunggu pengambilan. Tambahkan filter tanggal, ekspor Excel asli dan PDF. Simpan HPP saat lunas. Uji dua unit bermodal Rp70.000 ditambah dua unit Rp80.000, kemudian dua terjual @Rp100.000. Laba kotor yang diharapkan Rp50.000. Pastikan total ekspor sama dengan layar. Hubungkan pengaturan WA, alamat, jam, rekening dan metode bayar.

## Tahap 13 — Verifikasi sebelum terbit

> Jalankan build dan skenario PRD bagian 10. Periksa tampilan di 360, 390, dan 1280 piksel, terutama foto, ukuran tombol, keterbacaan dan navigasi bawah. Coba seluruh alur wali murid serta guru, cadangan dan pemulihan. Catat data nyata, integrasi dan keputusan yang masih dibutuhkan. Siapkan konfigurasi penerbitan Firebase Hosting dan aturan Firestore. Tunjukkan hasil lokal dan status pengujian sebelum publikasi.

## Ketentuan motion untuk semua tahap

> Terapkan ketentuan Motion antarmuka di PRD. Gunakan ease-out, durasi 200–300 ms, jeda 50 ms antaritem, umpan balik saat menekan tombol, dan titik asal panel sesuai tombol yang membuka. Uji dari kartu menuju detail dan dari Panduan ukuran menuju panel, termasuk pada preferensi gerak terbatas.
