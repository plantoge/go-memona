# Memona Soft Pine

Konsep FZADP untuk membaca dan menjelajahi memori. Nama produk tetap Memona; warna, tipografi, dan tata letak adalah usulan, bukan perubahan pada aplikasi.

## Pratinjau

Buka `memona-soft-pine.html`. Untuk varian desktop Perpustakaan Editorial, tambahkan `?layout=editorial` pada URL. Font dan aset disimpan lokal di `soft-pine-assets/`. Tidak perlu menjalankan backend. Data Atlas dan Teras fiktif; memori yang dibuat di demo hilang setelah halaman dimuat ulang.

Alternatif ungu–pink FZADP tersedia di [Soft Neon](soft-neon-design.md).

| Pratinjau | Gambar |
|---|---|
| Desktop terang | [Daftar dan pembaca](memona-soft-pine-desktop-light.png) |
| Desktop gelap | [Daftar dan pembaca](memona-soft-pine-desktop-dark.png), [graf](memona-soft-pine-desktop-dark-graph.png) |
| Ponsel | [Daftar terang](memona-soft-pine-mobile-light.png), [detail gelap](memona-soft-pine-mobile-dark-detail.png) |
| Alternatif Editorial | [Daftar desktop](memona-soft-pine-editorial-library.png), [pembaca desktop](memona-soft-pine-editorial-reader.png) |

## Arah visual

- Palet pinus: latar sage `#F1F5F0`, bidang baca `#F3F6EF`, aksi `#1D7242`, aksen jerami terbatas. Tema gelap memakai permukaan hijau tua, bukan inversi warna.
- Hanken Grotesk untuk judul, isi, dan kontrol. Angka revisi memakai angka tabular.
- A1 + B1 + M2/M6: sidebar menyatu, daftar dan detail berdampingan di desktop, navigasi kapsul serta layar daftar dan detail terpisah di ponsel. Graf memakai kanvas dan inspektor.
- Bentuk: kontrol beradius 15 px, bidang utama 28 px. Pemisah hanya pada baris yang berdekatan. Isi nota tetap pada permukaan padat; kaca digunakan pada navigasi bawah dan header setelah digulir.
- Gerak: indikator pil meluncur dalam 320 ms, tombol mengecil saat ditekan, dan judul, pencarian, serta isi masuk berurutan. Preferensi untuk mengurangi gerak dan transparansi dihormati.

## Kandidat tata letak lain

| Pilihan | Cara kerja | Kompromi |
|---|---|---|
| Perpustakaan Editorial (A4 + B18/B10) | Navigasi atas, daftar hasil satu kolom, pembaca lebar nyaman di layar terpisah. Varian ini tersedia di mockup. | Lebih nyaman untuk catatan panjang, tetapi berpindah catatan memerlukan kembali ke daftar. |
| Rel Ikon (A3 + B1) | Rel sempit, daftar di tengah, pembaca lebih lebar. | Pindah catatan tetap cepat. Ikon perlu nama aksesibel dan label agar navigasi mudah dipelajari. |
| Kanvas Graf (A7 + B24 + M14) | Graf menjadi layar utama, detail muncul di panel atau lembar bawah. | Cocok untuk menelusuri hubungan, tetapi daftar dan pencarian tetap perlu jalur langsung. |
