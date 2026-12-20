# PRD — Toko SD IST Imam Syafi'i

Versi 2.1 · Spesifikasi untuk Antigravity · Penyempurnaan proyek yang sudah ada

## Acuan final yang disetujui

Pengguna menetapkan berkas `Toko SD IST v8.figcraft` dalam folder proyek sebagai desain final. Gunakan berkas tersebut untuk membaca susunan, warna, tipografi, ukuran kartu, ikon, foto dan jarak elemen. Nama layer di dalam berkas dapat memuat V6 atau V7 karena layar tersebut diteruskan ke dokumen V8.

Jika beberapa frame menggambarkan fungsi yang sama, ikuti pemetaan di bagian 3. Fitur Cloudinary pada bagian 7.1 dan 7.2 melengkapi layar pengaturan yang tersedia. Gunakan gaya visual V8 untuk fungsi yang belum memiliki frame khusus.

## 1. Tujuan

Wali murid dapat mengecek stok sesuai ukuran dari HP, menyiapkan pesanan melalui WhatsApp, dan mengambil barang di sekolah. Satu guru mengelola barang masuk dari penjahit atau pemasok, pembayaran, pengambilan, dan laporan laba kotor.

**Keberhasilan utama** — Wali murid tahu ukuran mana yang tersedia. Guru dapat menjelaskan selisih antara jumlah barang di sekolah dan jumlah yang masih boleh dijual. Angka laporan dapat ditelusuri ke transaksi.

## 2. Instruksi untuk Antigravity

1. Baca seluruh PRD dan periksa implementasi yang tersedia. Lanjutkan dari tahap yang belum memenuhi syarat di bagian 9. Gunakan bahasa Indonesia untuk antarmuka dan petunjuk penggunaan.
2. Lanjutkan proyek React yang sudah tersedia di folder ini. Perbaiki halaman dan lengkapi fitur melalui komponen yang ada. Pertahankan riwayat Git, berkas pengguna, dan konfigurasi integrasi yang masih sesuai.
3. Pisahkan tampilan, logika stok dan laba, serta akses data. Gunakan data contoh lokal selama konfigurasi Firebase belum tersedia. Tandai mode demo dengan jelas dan jangan memasukkan transaksi contoh ke data operasional.
4. Setelah tiap tahap, jalankan pemeriksaan terkait, perbaiki kegagalan, dan laporkan hasil serta cara mencobanya. Lanjutkan bagian yang tidak bergantung pada data yang belum tersedia.
5. Target biaya layanan Rp0 selama penggunaan dalam kuota Spark. Gunakan Firebase Hosting dengan alamat bawaan web.app. Hindari layanan yang mengharuskan penagihan, domain berbayar, dan ketergantungan pada server berbayar.

## 3. Halaman dan referensi visual

Gunakan hanya dokumen final `Toko SD IST v8.figcraft` sebagai acuan visual implementasi. Gambar inspirasi di `I:/DESAIN UI/` merupakan riwayat referensi. Gunakan aset yang tertanam dalam dokumen final atau hasil ekspornya untuk prototipe. Isi data operasional dari admin setelah integrasi siap.

| Rute | Berkas referensi | Tampilan dan tindakan utama |
|---|---|---|
| / dan /beranda | Frame pembuka dan Beranda dalam V8 | Pembuka dengan foto penuh dan tombol Jelajahi toko menuju beranda. Beranda dengan banner, informasi pembelian, produk pilihan dan navigasi bawah. |
| /katalog | V6 · Kategori produk dalam V8 | Kartu foto penuh dengan gradasi dan deskripsi kiri. Pilihan Seragam, Tas, Songkok dan Buku. |
| /katalog?kategori=seragam | V7 · Seragam menurut hari dan gender dalam V8 | Foto dua kolom, filter hari serta gender, label Putra/Putri/Umum, harga dan stok. Kategori lain menggunakan pola daftar yang sesuai. |
| /produk/:id | V6 · Detail seragam dalam V8 | Foto memenuhi lebar layar, kembali di atas foto, panel krem, harga, deskripsi, panduan, pilihan ukuran, jumlah, stok dan tombol keranjang. |
| /keranjang | Frame Keranjang dalam V8 | Foto, varian, ubah jumlah, hapus, subtotal dan tombol WhatsApp. Pengambilan di sekolah. |
| /info-toko | Frame Info toko dalam V8 | Cara pesan, pembayaran aktif, alamat, jam dan kontak. |
| /admin/login | Frame Masuk guru dalam V8 | Email, kata sandi, tampilkan kata sandi, masuk dan pesan kesalahan. |
| /admin | Frame Ringkasan dalam V8 | Omzet, laba kotor, grafik, stok menipis, menunggu pengambilan dan transaksi terbaru. |
| /admin/produk, /admin/pembelian, /admin/penjualan, /admin/laporan, /admin/pengaturan | Frame admin terkait dalam V8 | Terapkan transaksi, ekspor dan pengaturan sesuai bagian 5–7. |
| Panel panduan dan pilihan Pramuka | Enam frame V8 dan frame Edit panduan dalam V8 | Putra, Putri, jilbab, rok Pramuka, set, ukuran Pramuka mandiri, serta editor guru. |

Gunakan navigasi bawah V8 di HP dengan Beranda, Produk, Keranjang dan Info. Tandai menu aktif dengan ikon, teks dan garis indikator. Tampilkan jumlah barang di keranjang. Detail produk memakai tombol kembali dan aksi keranjang seperti frame final.

Palet dasar mengikuti V8 dengan navy #193450, emerald #00664E, krem #FAF6F1, putih dan plum #702951 untuk identitas Putri. Cocokkan nilai akhir dan jenis huruf dengan dokumen final. Gunakan logo yang tampil di desain. Pertahankan foto penuh dan hierarki judulnya. Katalog dua kolom di HP dan menyesuaikan hingga empat di laptop. Pastikan teks terbaca dan isi tidak tertutup navigasi. Sediakan tampilan memuat, kosong, gagal dan coba lagi.

Setiap kali pengunjung membuka alamat utama, tampilkan layar sambutan. Tombol Jelajahi toko membuka /beranda. Navigasi Beranda di dalam toko langsung menuju /beranda. Pertahankan akses langsung ke produk dan admin.

## 4. Alur wali murid

1. Buka katalog tanpa login. Pilih varian dan jumlah. Produk tanpa ukuran memakai satu varian Standar.
2. Simpan ID varian dan jumlah di keranjang browser. Gabungkan varian identik, pisahkan ukuran berbeda. Pertahankan isi saat halaman dimuat ulang.
3. Baca ulang harga dan stok sebelum membuka WA. Jika berubah, tampilkan selisih dan minta pengguna meninjau ulang. Jika stok tidak cukup atau gagal diperiksa, tahan proses dan jelaskan tindakan berikutnya.
4. Buka tautan wa.me dengan nomor toko format internasional dan teks yang sudah dikodekan. Jika nomor belum diisi, sediakan salin pesan dan jelaskan bahwa WA belum dikonfigurasi.
5. Membuka WA tidak membuktikan pesan terkirim. Jangan membuat penjualan, mengurangi stok atau mengosongkan keranjang otomatis. Guru mencatat pesanan dari chat yang diterima.

Contoh pesan dengan data simulasi

> Assalamu’alaikum, saya ingin memesan seragam putih ukuran M sebanyak 2 buah × Rp105.000.  
> Estimasi total Rp210.000. Saya akan mengambilnya di sekolah. Mohon konfirmasi ketersediaannya.

Untuk beberapa produk, tulis satu baris per varian dan satu total keseluruhan.

### 4.1 Filter dan label foto katalog

Ikuti frame yang dipetakan di bagian 3 dalam dokumen V8. Foto memenuhi setiap kartu kategori dengan produk di kanan dan gradasi navy transparan di kiri untuk judul dan deskripsi putih. Seluruh kartu dapat ditekan. Di layar detail, foto memenuhi lebar layar hingga tepi atas, tombol kembali di atas foto, dan panel krem bersudut bulat memuat informasi produk.

Khusus Seragam, tampilkan pilihan Senin–Selasa, Rabu–Kamis, Jumat–Sabtu dan kelompok Semua, Putra, Putri. Gabungkan kedua filter. Guru dapat menetapkan beberapa kelompok hari per produk. Awalnya semua hari dan semua gender terlihat. Tekan ulang hari aktif untuk melepas pilihan. Atur ulang menghapus kedua filter. Produk tanpa jadwal muncul hanya saat semua hari ditampilkan. Jangan gunakan jadwal simulasi sebagai data resmi.

Jadwal berlaku untuk seluruh kelas. Tambahkan tombol khusus Seragam olahraga di halaman Seragam yang membuka koleksi olahraga. Pilihan gender tetap tersedia. Guru dapat menandai produk olahraga. **Keputusan pemilik (Tahap 4):** Seragam olahraga wajib dibeli sebagai **1 set dengan ukuran yang sama** (baju dan celana satu ukuran) dan bersifat **unisex (`Umum`)**.

Tampilkan daftar dua kolom dengan label Putra, Putri, atau Umum di sudut foto, nama, harga dan stok. Jika hasil kosong, tawarkan Atur ulang. Pertahankan filter saat kembali dari detail. Uji semua kombinasi, termasuk barang Umum dan stok habis.

- Guru dapat memilih Putra, Putri, atau Umum pada formulir produk. Produk lama tanpa kategori tampil sebagai Umum sampai guru mengaturnya.
- Semua menampilkan seluruh produk aktif. Putra menampilkan produk Putra dan Umum. Putri menampilkan produk Putri dan Umum. Umum hanya menampilkan produk Umum. Label pada foto tetap menunjukkan kategori asli produk.
- Gabungkan pilihan tersebut dengan pencarian, jenis produk dan filter stok. Tampilkan pesan jika hasil kosong. Pastikan pengguna bisa membedakan label dari teksnya tanpa mengandalkan warna.

### 4.2 Panduan ukuran per produk

Acuan visual panduan ada di enam layar V8. Gunakan label Putra dengan aksen navy dan Putri dengan aksen plum. Panduan mengikuti produk dan kelompok yang dipilih. Pada tahap A gunakan tabel kosong di pratinjau guru. Pada tahap B hubungkan ke Firestore.

- Pisahkan tabel atasan Putra dan Putri. Masing-masing berisi lebar dada, panjang baju, dan panjang lengan. Sesuaikan gambar dengan model produk aktual.
- Jilbab Putri memiliki tabel sendiri. Ukur panjang depan dari dagu ke ujung depan, panjang belakang dari puncak kepala ke ujung belakang, dan keliling bukaan wajah tanpa menarik kain.
- Ukur panjang rok dari tepi atas ban pinggang sampai ujung bawah, termasuk ban pinggang. Rok terpisah juga memiliki lingkar pinggang dan lingkar pinggul.
- Untuk seragam yang dijual satu set dengan satu ukuran, tampilkan panjang rok dalam kolom tersendiri di samping lebar dada dan panjang baju. Gunakan satu varian set.
- **Keputusan pemilik (Revisi Tahap 6):** Seragam **Pramuka Putri** wajib dibeli **1 set (atasan + rok) dengan 1 pilihan ukuran yang sama** (`Set S`, `Set M`, `Set L`, `Set XL`). Pemilihan ukuran terpisah antara atasan dan rok **dihilangkan**; **panduan ukuran tetap ditampilkan** dengan kolom gabungan (Lebar dada, Panjang baju, Panjang lengan, Panjang rok). Harga paket disesuaikan dan ditetapkan oleh penjahit dan guru. **Jilbab Putri** tetap boleh dibeli **satuan** tanpa seragam atasan dan rok, dengan **harga dan stok yang berbeda pada setiap ukuran**. Seluruh panel panduan ukuran seragam dilengkapi **ilustrasi cara mengukur** berlabel titik ukur (`A`, `B`, `C`, `D`) agar mudah dipahami wali murid.
- Uji atasan M dengan rok L, salah satu ukuran habis, serta set satu ukuran. Pastikan data jilbab tampil hanya pada produk terkait. Konfirmasikan titik ukur dengan penjahit sebelum penerbitan.

- Dalam Kelola produk, guru memilih produk dan membuka Panduan ukuran. Mulai dengan draf privat, satu baris per varian, kolom ukuran dalam cm, cara mengukur, gambar petunjuk dan toleransi opsional. Guru dapat mengubah kolom, menambah baris yang terkait varian, menyimpan draf, melihat pratinjau, menerbitkan atau menyembunyikan panduan.
- Sediakan templat baju (lebar dada, panjang baju, lengan), celana atau rok (lingkar pinggang, pinggul, panjang), songkok (lingkar kepala), tas (tinggi, lebar, kedalaman) dan kustom. Bedakan ukuran barang dari ukuran tubuh. Jangan mengisi angka perkiraan.
- Simpan draf di sizeGuideDrafts dengan akses khusus UID guru. Saat terbit, salin hanya data siap tampil ke sizeGuide pada produk publik. Validasi semua varian aktif terisi, angka positif dalam cm, koma desimal didukung. Saat disembunyikan hapus salinan publik. Jangan tampilkan tabel yang tidak lagi cocok dengan varian aktif.
- Tombol Panduan ukuran di samping pilihan ukuran hanya muncul jika panduan diterbitkan. Buka panel berisi cara ukur dan tabel dengan varian terpilih disorot. Menutup panel mempertahankan pilihan dan jumlah.
- Uji produk tanpa panduan, draf parsial, varian berubah, terbit dan sembunyikan kembali. Pastikan pengunjung tidak dapat membaca draf dan panduan satu produk tidak muncul pada produk lain.

## 5. Alur guru dan aturan stok

**Produk** — Tambah, ubah dan nonaktifkan produk atau varian. Catat stok awal, modal awal, harga jual dan batas stok menipis per varian. Koreksi stok membutuhkan alasan. Pertahankan riwayat produk yang sudah pernah terjual.

**Pembelian** — Catat pemasok, tanggal, referensi, varian, jumlah dipesan, biaya satuan dan status pembayaran pemasok. Setiap penerimaan memiliki ID, tanggal dan jumlah tersendiri. Tambah stok hanya sebanyak barang yang baru diterima. Tolak penerimaan melebihi sisa pesanan.

**Penjualan** — Guru membuat pesanan dari WA atau transaksi langsung di sekolah. Pisahkan status pembayaran dan pengambilan. Tunai dan transfer aktif. QRIS nonaktif sampai guru mengaktifkannya setelah merchant tersedia. Guru memeriksa pembayaran secara manual. Versi awal mengasumsikan pembayaran penuh.

**Stok tersedia = stok fisik − jumlah lunas yang belum diambil.** Semua nilai per varian dan tidak boleh negatif.

| Peristiwa untuk q unit | Fisik | Lunas belum diambil | Tersedia |
|---|---:|---:|---:|
| Pesanan belum dibayar atau dibatalkan sebelum lunas | tetap | tetap | tetap |
| Barang diterima dari pemasok | +q | tetap | +q |
| Guru konfirmasi lunas sebelum pengambilan | tetap | +q | −q |
| Barang lunas diambil | −q | −q | tetap |
| Bayar sekaligus ambil | −q | tetap | −q |
| Pembatalan lunas sebelum diambil dengan pengembalian dana | tetap | −q | +q |
| Retur setelah diambil, dana dikembalikan dan barang layak jual diterima kembali | +q | tetap | +q |

Periksa stok lagi saat konfirmasi pelunasan. Simpan perubahan seluruh item, status, stok publik, data internal dan riwayat dalam satu transaksi Firestore. Jika satu item gagal, batalkan seluruh perubahan. Gunakan ID tindakan yang stabil saat mencoba ulang dan periksa status sebelumnya agar klik ganda tidak menggandakan transaksi. Jangan tampilkan berhasil sebelum penyimpanan terkonfirmasi.

Catat pembatalan atau retur sebagai transaksi pembalik yang merujuk transaksi asli. Batasi jumlah retur sesuai sisa yang belum diretur. Pisahkan barang rusak dari stok layak jual.

## 6. Laporan dan perhitungan

Guru memilih rentang tanggal dan mengunduh Excel (.xlsx) atau PDF dari browser. Sediakan rincian penjualan per metode bayar, pembelian dan penerimaan, posisi stok saat ini, riwayat pergerakan, serta laba kotor. Tampilkan periode, waktu ekspor dan total yang sama dengan layar. Gunakan rupiah dan zona waktu sekolah.

Aturan perhitungan laba kotor

- Akui penjualan internal saat lunas. Pengambilan tidak menambah omzet lagi. Pembalikan mengurangi penjualan dan HPP terkait pada tanggal pembalikan.
- Gunakan rata-rata tertimbang per varian. Modal baru = (nilai stok tersedia lama + biaya barang baru diterima) ÷ (jumlah tersedia lama + jumlah baru diterima). Barang lunas sudah memiliki HPP tersimpan. Saat stok tersedia nol, gunakan biaya penerimaan selanjutnya untuk stok baru.
- Simpan nama, varian, harga jual, jumlah dan harga pokok saat lunas. Saat barang kembali ke stok tersedia, gunakan HPP asli untuk menghitung ulang nilai persediaan. Pertahankan presisi perhitungan dan bulatkan total baris ke rupiah secara konsisten.
- Laba kotor = penjualan setelah pembalikan − harga pokok barang terjual setelah pembalikan. Biaya operasional dan laba bersih di luar versi awal.

## 7. Teknologi dan akses

Gunakan React, TypeScript, Vite, CSS responsif, Firebase Authentication email/kata sandi, Cloud Firestore, Firebase Hosting dan GitHub. Atur semua rute aplikasi agar bisa dibuka langsung atau dimuat ulang.

| Koleksi usulan | Isi | Hak baca |
|---|---|---|
| products | Nama, kategori, foto, deskripsi, varian, harga jual dan stok tersedia | Publik untuk produk aktif |
| publicSettings | Nama toko, nomor WA, alamat, jam dan metode bayar aktif | Publik |
| inventory | Stok fisik, jumlah menunggu pengambilan, modal dan batas stok | Guru |
| purchases, receipts | Pembelian dan penerimaan barang | Guru |
| sales | Item, status, metode, waktu pembayaran dan pengambilan | Guru |
| movements, reversals | Perubahan stok, alasan, referensi dan pembalikan | Guru |

Semua penulisan hanya untuk UID guru yang ditetapkan melalui konfigurasi tepercaya. Terapkan lewat Firestore Security Rules dengan akses lain ditolak secara bawaan. Uji akun lain yang berhasil login tetapi bukan guru. Jangan simpan modal atau data pembeli dalam dokumen publik. Jangan memasukkan kata sandi, kunci akun layanan atau cadangan operasional ke Git.

Gunakan Cloudinary untuk foto produk, kategori, banner, logo dan gambar QRIS. Simpan URL HTTPS, public_id, resource_type, version, dimensi dan teks alternatif bersama referensi media di Firestore. Perubahan media dari admin langsung digunakan website setelah disimpan. Aset lokal boleh dipakai selama demo. Sediakan ekspor cadangan JSON khusus guru serta prosedur pemulihan yang diuji pada data terpisah.

### 7.1 Pengelolaan gambar dan tampilan melalui admin

Keputusan pengguna — gunakan Cloudinary dengan target paket gratis, selama penggunaan dalam kuota. Pengguna sudah membuat akun. Periksa konfigurasi yang tersedia tanpa menampilkan rahasia. Periksa dokumentasi dan batas layanan saat implementasi.

- Produk mendukung unggah, pratinjau, ganti, lepas foto, pengurutan galeri dan pemilihan foto utama.
- Kategori mendukung foto, judul, deskripsi dan urutan tampil.
- Beranda mendukung banner, judul, deskripsi, label tombol, tujuan tombol, status aktif dan urutan banner serta pilihan produk unggulan.
- Identitas toko mendukung logo, nama, alamat, nomor WhatsApp dan jam layanan. Pengaturan pembayaran mendukung rekening, gambar QRIS dan status aktif.
- Sediakan halaman Media di admin. Tampilkan ukuran berkas, pratinjau dan kemajuan unggah. Usulkan batas awal 5 MB per foto dan format JPEG, PNG atau WebP. Optimalkan gambar tampilan sesuai ukuran kartu. Gunakan SVG hanya untuk aset vektor tepercaya yang ditinjau terpisah.
- Penggantian dilakukan dengan mengunggah aset baru terlebih dahulu. Setelah berhasil, simpan referensi baru di Firestore. Jika unggah atau penyimpanan gagal, pertahankan referensi lama dan tampilkan opsi mencoba ulang. Jangan menghapus aset lama sebelum referensi baru tersimpan.
- Melepas gambar dari produk tidak otomatis memusnahkan aset Cloudinary yang mungkin dipakai di tempat lain. Penghapusan permanen dari Media memerlukan konfirmasi dan pemeriksaan referensi. Aset yang masih digunakan ditolak untuk dihapus.

### 7.2 Layanan server untuk Cloudinary

Unggah langsung dari dashboard membutuhkan endpoint server untuk menandatangani unggahan. Pilih layanan server dengan paket gratis yang kompatibel saat implementasi. Ini merupakan dependensi tambahan di luar Firebase Spark dan harus didokumentasikan sebelum integrasi produksi.

- Server memverifikasi Firebase ID token dan kecocokan UID guru untuk setiap permintaan tanda tangan dan penghapusan. Batasi format, ukuran, folder tujuan serta parameter unggah yang diizinkan melalui preset yang dikendalikan server.
- Simpan CLOUDINARY_API_SECRET di penyimpanan rahasia server. Jangan masukkan rahasia ke variabel VITE_, kode browser atau Git. Cloud name dan API key dapat menjadi konfigurasi publik.
- Penghapusan dan penandatanganan hanya dijalankan setelah otorisasi server. Membatasi halaman admin saja tidak membatasi API Cloudinary.
- Uji unggah lewat HP, token kedaluwarsa, pengguna lain, file berlebih, unggah gagal, penyimpanan referensi gagal, percobaan ulang, gambar bersama dan penggantian banner tanpa penerbitan ulang.
- Jika akun atau endpoint belum tersedia, lanjutkan demo lokal dan tandai fitur unggah belum terhubung. Catat penggunaan kuota dan cara memeriksanya di dokumentasi operasional.

## 8. Batas versi pertama dan bahan yang dibutuhkan

Tidak ada akun wali murid, pengiriman, reservasi sebelum lunas, pembayaran otomatis, sinkronisasi chat WA, atau banyak petugas.

Untuk demo, gunakan sekitar 10 produk contoh. Sebelum peluncuran, isi logo, foto, daftar varian, modal, harga jual, stok, nomor WA, alamat, jam layanan, zona waktu, konfigurasi Firebase dan UID guru. Jangan menampilkan data contoh sebagai data sekolah.

## 9. Urutan implementasi

Pemeriksaan awal kode menemukan halaman pembelian, penjualan dan laporan belum terdaftar pada rute, filter hari belum diterapkan, dan data foto demo sebagian kosong. Verifikasi ulang kondisi ini sebelum mengubah kode karena proyek dapat diperbarui pengguna atau Antigravity.

Urutan penyempurnaan dimulai dari tampilan wali murid sesuai V8 dan aset yang benar, dilanjutkan filter dan panduan, pengelolaan produk serta media, transaksi, kemudian laporan. Setiap fitur selesai harus dapat dicoba melalui navigasi website.

| Tahap | Hasil yang harus bisa dicoba | Syarat selesai |
|---|---|---|
| A — Prototipe lokal | Semua halaman utama dengan data contoh, navigasi dan keranjang | Bisa memilih ukuran, mengubah jumlah dan melihat pesan WA pada lebar 360, 390 dan 1280 piksel |
| B — Firebase | Login, aturan akses, katalog dan pengelolaan produk | Uji izin menggunakan emulator. Hanya guru dapat mengubah data dan membaca modal |
| C — Transaksi | Pembelian, penerimaan, penjualan, pelunasan, pengambilan dan pembalikan | Seluruh skenario stok di bagian 10 lulus |
| D — Laporan | Dashboard, filter, Excel, PDF dan cadangan | Angka layar dan ekspor cocok. Pemulihan diuji |
| E — Peluncuran | Build produksi, konfigurasi Hosting, aturan Firestore dan README | Uji akses langsung, akun guru, stok publik dan WA dengan konfigurasi toko yang benar |

README perlu menjelaskan cara menjalankan demo, mengatur Firebase dan Cloudinary, memasang endpoint server, mengunggah foto dan banner, menguji otorisasi serta aturan database, membuat cadangan, memulihkan data, serta menerbitkan Hosting dan aturan Firestore. Catat pengujian yang belum bisa dilakukan.

## 10. Skenario penerimaan wajib

Gunakan data awal terpisah untuk setiap skenario.

| Uji | Hasil yang diharapkan |
|---|---|
| Buka WA dari keranjang berisi dua ukuran | Dua baris benar, total cocok, tidak ada transaksi atau perubahan stok |
| Fisik 10, bayar 2 lalu ambil 2 | Setelah bayar 10 fisik, 2 menunggu, 8 tersedia. Setelah ambil 8 fisik, 0 menunggu, 8 tersedia |
| Fisik 10, bayar tunai dan ambil 2 sekaligus | Fisik dan tersedia menjadi 8, satu penjualan |
| Sisa 1 diproses dari dua tab untuk pesanan berbeda | Hanya satu pelunasan berhasil. Stok akhir 0 |
| Klik konfirmasi dua kali untuk pesanan yang sama | Satu perubahan stok dan satu pencatatan omzet |
| Pesan 20 dari penjahit, terima 12 lalu 8 | Tambahan stok berturut-turut 12 dan 8, total 20 |
| Dua unit bermodal Rp70.000 ditambah dua unit Rp80.000, jual dua unit masing-masing Rp100.000 | Modal rata-rata Rp75.000, omzet Rp200.000, HPP Rp150.000, laba kotor Rp50.000 |
| Batalkan transaksi lunas sebelum diambil dan kembalikan dana | Stok tersedia pulih, fisik tetap, omzet dan HPP dibalik sekali |
| Retur satu unit layak jual setelah diambil | Stok bertambah satu, nilai pembalikan memakai transaksi asli, retur berlebih ditolak |
| Pengunjung atau akun selain guru mengakses data internal langsung | Pembacaan data privat dan semua penulisan ditolak oleh Firestore |
| Bandingkan screenshot implementasi dengan frame final pada lebar 390 piksel | Foto, logo, palet, susunan, kartu gradasi, navigasi dan tombol sesuai V8. Catat perbedaan yang belum diperbaiki |
| Kunjungi seluruh halaman melalui menu pengguna dan guru | Pembelian, penjualan, laporan, pengaturan dan editor panduan dapat dibuka dan digunakan |
| Ganti foto kategori, banner dan logo melalui admin | Gambar baru tampil setelah penyimpanan berhasil, tanpa build ulang |

## 11. Keputusan yang masih perlu data pengguna

- **Pramuka Putri (Disetujui pemilik — Revisi Tahap 6):** Atasan dan rok wajib dibeli 1 set dengan **1 pilihan ukuran yang sama** (tanpa pemilih ukuran terpisah); **panduan ukuran tetap ditampilkan** beserta ilustrasi cara mengukur seluruh seragam. Harga paket disesuaikan dan ditetapkan oleh penjahit dan guru. Khusus **Jilbab Putri**, boleh dibeli satuan tanpa atasan/rok dengan harga berbeda tiap ukuran. Angka harga operasional diisi guru sebelum peluncuran.
- Jadwal pemakaian, tabel ukuran, harga modal, harga jual dan stok nyata diisi guru. Semua angka contoh harus ditandai dalam demo.
- **Seragam olahraga (Disetujui pemilik — Tahap 4):** Wajib dibeli sebagai **1 set dengan ukuran yang sama** (baju dan celana satu ukuran) dan bersifat **unisex (`Umum`)**.
- Metode modal rata-rata tertimbang telah disetujui. Gunakan aturan transaksi pada bagian 5 dan 6.
- **Daftar produk utama & kategori kustom (Disetujui pemilik — Revisi pasca Tahap 13):** Daftar produk utama (`Pilih produk yang dikelola` di admin sekaligus katalog wali murid) berisi **15 produk**: `Seragam Merah Putih Putra`, `Seragam Merah Putih Putri`, `Seragam Hijau Putra`, `Seragam Hijau Putri`, `Seragam Pramuka Putra`, `Seragam Pramuka Putri`, `Seragam Olahraga` (unisex 1 set ukuran sama), `Jilbab Merah Putih`, `Jilbab Hijau`, `Jilbab Pramuka` (satuan, harga per ukuran berbeda), `Buku LKS`, `Buku Diniyah`, `Buku Tulis`, `Tas`, dan `Songkok`. Jadwal awal: Merah Putih (`Senin-Selasa`), Hijau (`Rabu-Kamis`), Pramuka (`Jumat-Sabtu`), Olahraga (koleksi olahraga). Editor produk menyediakan tombol opsional **`+ Kategori sendiri`** yang otomatis menambahkan kategori baru ke `/admin/produk`, `/admin/pengaturan`, dan katalog wali murid `/katalog`.

### Motion antarmuka

Gunakan ease-out cubic-bezier(.16, 1, .3, 1). Detail produk muncul selama 280 ms dari arah kartu yang dipilih. Panel atau menu baru memakai pusat tombol pemicu sebagai titik asal selama 240 ms. Kartu produk dan kategori muncul berurutan dengan jeda 50 ms per item dan durasi 240 ms. Tombol aktif mengecil ke 97% saat ditekan dan kembali dalam 200 ms. Jangan menunda aksi klik. Hormati prefers-reduced-motion dengan umpan balik warna tanpa animasi gerak.
