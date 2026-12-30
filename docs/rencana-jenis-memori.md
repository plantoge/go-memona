# Perubahan jenis memori dan Hub

Status: implementasi kategori admin dan workspace, Hub, serta pengosongan permanen. Versi Hub dan modal tambah memori telah dipasang pada host yang disetujui; penempatan CRUD jenis mengikuti pembaruan UI terbaru.

## Perilaku yang diminta

Alur sederhana: buka Memori → catatan baru masuk Hub → centang catatan → pilih jenis tujuan → Pindahkan. Tombol **+ Tambah jenis** sejajar dengan filter **Semua**, **hub**, dan jenis lainnya di halaman Semua memori maupun workspace. Form dan daftar pengelolaan terbuka dalam modal **Kelola jenis**, bukan kartu/panel yang menggeser daftar memori. Tidak ada halaman/menu Jenis terpisah. Tambah hanya meminta nama; ID dibuat otomatis. Ubah nama dan hapus tersedia pada daftar jenis yang sama. Modal menjaga fokus keyboard, mengembalikan fokus ke pemicu saat ditutup, mencegah penutupan saat menyimpan, dan mengonfirmasi pembuangan isian yang belum disimpan. Hub tidak dapat diubah/dihapus, dan penghapusan jenis kosong memerlukan konfirmasi. Tombol hapus semua memori tetap khusus admin, dipisahkan pada **Penyimpanan → Hapus semua memori**.

- Jenis catatan dikelola pengguna melalui modul CRUD di dashboard.
- Modal besar **Kelola jenis** menampilkan pohon jsTree dalam satu kolom. Gunakan **Jenis utama** di atas pohon atau buka **⋯** pada baris jenis. **Tambah turunan**, **Ubah nama**, **Pindahkan ke…**, dan konfirmasi **Hapus** terbuka langsung di bawah baris itu. Satu induk boleh memiliki beberapa turunan dan setiap turunan bisa bercabang lagi. Geser jenis ke induk baru atau gunakan **Pindahkan ke…** lewat keyboard dan layar sentuh; **Tingkat utama** melepaskannya dari induk. Pohon mengikuti hasil penyimpanan server, dan kegagalan ditampilkan di baris terkait. Filter dan tujuan pindah catatan menampilkan jalur lengkap agar jenis bernama sama pada cabang berbeda mudah dibedakan. Filter memilih jenis yang ditekan.
- `hub` merupakan jenis bawaan dan tujuan wajib semua catatan baru dari MCP.
- Pengguna memindahkan catatan dari Hub ke jenis pilihannya melalui dashboard, termasuk pemindahan beberapa catatan sekaligus.
- Revisi isi oleh agen mempertahankan jenis yang telah dipilih pengguna.
- Tombol **Kosongkan memori** tersedia khusus admin hanya pada **Penyimpanan**, bukan di halaman **Semua memori**. Tombol membuka modal dan tidak langsung menghapus. Pengguna wajib mengetik `KOSONGKAN SEMUA MEMORI` serta mencentang persetujuan. Cakupannya seluruh catatan/skill, arsip, dan histori semua proyek/workspace, bukan hanya hasil filter. Akun, sesi, API key, konfigurasi, jenis, serta backup eksternal bukan sasaran tombol tersebut. Uji UI memakai callback sintetis tanpa penghapusan data nyata.
- Di bawah tombol pengosongan, bagian **File catatan memori** menampilkan root data dan direktori `notes` absolut di server, serta path relatif, ukuran file canonical, dan waktu modifikasi seluruh revisi termasuk arsip. Endpoint `GET /api/storage-files` khusus sesi admin, baca-saja, tanpa isi catatan atau akses path bebas; API key MCP tidak mendapat akses. Maksimal 100 file per halaman dengan cursor tervalidasi; pemindaian metadata dibatasi 20.000 entri/5 detik. Hasil tidak lengkap diberi peringatan, bukan dinyatakan kosong/bersih. Laporan `/api/storage-health` tetap agregat tanpa path.
- Pengguna meminta tombol pengosongan; tidak ada penghapusan data langsung dari sesi pengembangan.

## Temuan implementasi yang perlu ditangani bersama

Jenis saat ini adalah kontrak storage, bukan hanya label UI. Validasi histori menolak perubahan jenis. `skill` memiliki aturan publish dan metadata khusus; `handoff` dipaksakan oleh jalur idempotensi; ringkasan proyek dibatasi pada `knowledge`. Mengganti dropdown saja tidak cukup.

Perubahan membutuhkan registry jenis persisten, pemindahan yang menghasilkan revisi baru serta dapat dibaca ulang setelah restart, pemisahan perilaku legacy dari kategori buatan pengguna, dan kontrak MCP yang konsisten termasuk replay `operation_id`.

Pengosongan permanen membutuhkan rancangan recovery ketika terjadi interupsi atau kegagalan filesystem. Jangan menghapus berkas revisi satu per satu tanpa protokol pemulihan. Lock writer, snapshot pembaca, indeks receipt idempotensi, relasi, arsip, dan data staging harus dipertimbangkan. Backup konsisten mengikuti prosedur penghentian aplikasi dan restore terpisah; tidak boleh menganggap salinan data aktif sebagai backup konsisten.

Endpoint pengelolaan harus mengikuti autentikasi, scope workspace, dan CSRF yang sudah ada. Dashboard admin dan workspace pengguna memiliki jalur berbeda; batas akses tidak boleh diperluas sebagai bagian perubahan jenis.

## Verifikasi yang diperlukan

- CRUD jenis dan penghapusan jenis yang masih dipakai.
- Semua jalur create MCP masuk Hub, termasuk `save_handoff` dengan dan tanpa `operation_id`.
- Agen tidak memindahkan kembali catatan yang sudah dikategorikan pengguna.
- Pemindahan satu/banyak catatan, konflik revisi, histori, restart, dan relasi.
- Pengosongan hanya memori yang dikonfirmasi, termasuk arsip/histori; akun dan key tetap valid.
- Kegagalan/interupsi pengosongan dan pemulihan yang terdokumentasi.
- Uji otorisasi dan CSRF, serta UI keyboard/mobile dan state gagal/loading.

## Status sesi penyusunan

Kategori organisasi terpisah dari `kind` legacy agar histori dan perilaku skill tetap dapat dibaca. Field `category` yang kosong berarti `hub`; agen tidak memiliki field input untuk mengubah kategori. Catatan baru tanpa `kind` mendapat tipe Hub. Klien lama tetap diterima, tetapi kategori baru selalu Hub. CRUD tersedia pada dashboard admin dan workspace pribadi/tim, terisolasi menurut workspace. Pemindahan menambah revisi, termasuk untuk arsip; revisi agen mempertahankan kategori. Registry jenis memakai ID stabil, sehingga perubahan nama tidak mengubah histori. Jenis yang masih dipakai catatan aktif/arsip tidak dapat dihapus. Pemindahan massal memproses catatan berurutan; konflik dapat menghasilkan sebagian berhasil dan UI melaporkan jumlahnya. Admin memfilter kategori sebelum batas 500 hasil; workspace memfilter hasil yang dimuat.

`parent_id` pada registry jenis menyimpan ID induk dalam lingkup yang sama. Jenis lama tanpa `parent_id` langsung tampil di tingkat utama. Pemindahan cabang mengubah induknya saja; turunan dan catatan tetap terhubung melalui ID semula, tanpa menambah revisi catatan. Hub tetap jenis utama tanpa turunan. Server menolak tujuan yang tidak ada, tujuan lintas workspace, siklus, dan penghapusan jenis yang masih memiliki turunan.

Tombol pengosongan admin menghapus seluruh catatan instalasi, bukan hanya proyek terfilter. Perlu sesi admin, CSRF, teks `KOSONGKAN SEMUA MEMORI`, dan konfirmasi UI. Koleksi `notes` ditukar atomik dengan direktori kosong di bawah lock writer. Direktori lama `.memory-purge` dihapus permanen tanpa mengikuti symlink; staging juga dikosongkan. Startup menyelesaikan tombstone penghapusan yang terinterupsi sebelum melayani permintaan. Tidak ada backup otomatis setelah operasi berhasil. Akun, key, audit, konfigurasi, registry kategori, serta backup eksternal dipertahankan. Penghapusan filesystem bukan jaminan secure erase media fisik. Catatan baru yang masuk sesudah operasi selesai dapat muncul lagi.

Tidak ada pengosongan data nyata yang dijalankan. Deployment sebelumnya menyertakan backup konsisten sebelum restart, pemeriksaan health/aset, dan perbandingan hash berkas revisi tanpa menampilkan isinya. Fixture browser CRUD dan daftar ada di `frontend/tests/memory-list-preview.html`; seluruh data fixture sintetis. Pengujian backend memakai direktori/database temporer. Pemulihan hanya dari backup eksternal yang dibuat operator sebelum pengosongan, mengikuti prosedur stop dan restore terpisah di docs/operations.md. Perubahan format kategori perlu binary terbaru; jangan rollback ke binary lama yang tidak mengenal field category/jenis hub tanpa restore yang sesuai.
