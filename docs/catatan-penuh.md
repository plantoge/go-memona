# Catatan Markdown penuh dan transfer besar

## Kontrak penyimpanan

Isi catatan baru/revisi tidak lagi dibatasi 64 KiB. Memona menyimpan seluruh teks UTF-8 yang diterima tanpa NUL, tanpa pemotongan, ringkasan otomatis, atau pemecahan wajib menjadi beberapa memori. Tidak ada konfigurasi kuota tetap per isi catatan. Kapasitas disk/inode, waktu kerja, batas RAM untuk jalur JSON, dan kemampuan klien tetap terbatas; ini bukan janji sumber daya tak terhingga.

Revisi baru memakai format canonical V2: metadata JSON kosong pada field `content`, `_format:2`, `_content_bytes`, dan SHA-256 badan Markdown. Isi asli disimpan **sekali**, di badan berkas, dengan satu newline pembingkai yang bukan bagian dari teks asli. Pembaca memverifikasi ukuran/checksum, UTF-8, urutan revisi dan transisi lifecycle. Metadata mempunyai batas tersendiri; bukan pembatas badan Markdown.

Format lama tetap dibaca/dites dan tidak dimigrasi atau ditulis ulang. Penulisan tetap staging, fsync, dan rename atomik tanpa menimpa tujuan. Pembatalan/error sebelum commit tidak membuat catatan parsial; disk penuh atau error setelah rename dapat berarti commit berhasil tetapi sinkronisasi belum terkonfirmasi. Periksa hasil/retry idempoten sebelum mengirim operasi baru. Sisa staging canonical dari kegagalan tidak dihapus otomatis.

## Dashboard/API

- Editor tidak menolak isi di atas 64 KiB. Pemilihan file Markdown/teks mengirim file asli tanpa memuat seluruh file ke textarea; file menggantikan seluruh isi. Teks textarea dikirim sebagai Blob.
- Admin: `POST /api/notes/stream`, multipart dengan bagian pertama `metadata` (JSON maksimal 64 KiB, `content:""`) dan bagian kedua/terakhir `content` (file/teks lengkap). Metadata revisi menyertakan `id` dan `expected_revision`. Create/revise memberi receipt `id`, `revision`, `content_stored_full:true`.
- Workspace: `POST /api/user/notes/stream?workspace_id=...`, scope selalu ditentukan membership server, bukan project kiriman klien. Tetap memakai sesi, host/origin, dan CSRF.
- Unggahan streaming tidak mempunyai batas byte total per catatan; memakai spool disk dan buffer 32 KiB. Batas slot kerja tetap delapan, deadline transfer maksimal sepuluh menit. Metadata tidak boleh berisi content kedua atau bagian tambahan. Setelah fase commit dimulai, operasi durability diselesaikan walaupun request dibatalkan.
- JSON create/revise lama tetap tersedia; request catatan/MCP maksimal 16 MiB termasuk escaping/metadata. Batas JSON untuk login/pengaturan lain tetap 128 KiB. Untuk file besar gunakan streaming, bukan menaikkan batas semua request.
- Detail `?history=paged` menampilkan halaman awal maksimal 64 KiB dan penanda `content_truncated`, `content_next_offset`, `content_bytes`. Riwayat menampilkan preview maksimal 16.000 byte per revisi, 20 revisi per halaman. Perbandingan isi tetap preview, bukan diff penuh.
- `GET /api/notes/<id>/content-page?revision=N&offset=B` memberi halaman UTF-8 dan `next_offset`; gunakan revisi yang sama untuk semua halaman. Jalur workspace setara membutuhkan workspace_id.
- `GET /api/notes/<id>/download?revision=N` mengunduh badan Markdown asli lengkap, bukan canonical metadata. Endpoint workspace setara memeriksa membership, project, dan arsip.
- Editor wajib memuat semua halaman sebelum menyunting preview; jika gagal, jangan membuka editor dengan isi terpotong. Penyuntingan textarea masih tergantung RAM/browser; file besar dapat disimpan langsung melalui pilihan file/API tanpa dimuat ke textarea.

## MCP dan pencarian

`read_memory`/`get_skill` menerima `revision`, `offset`, `limit` (4–65536 byte). `content_truncated`, `next_offset`, `total_bytes` membedakan halaman dari seluruh isi. Anggaran respons konteks AI bukan kapasitas penyimpanan. `get_context` dapat memberi kutipan berlabel terpotong, tidak menulis ulang catatan asli.

Respons `save_memory`/`save_handoff`/`revise_memory` dan JSON HTTP menahan bentuk catatan lama untuk isi kecil; untuk badan di atas 64 KiB, `content` respons kosong dengan `content_omitted:true` dan `content_stored_full:true`. Ini penghilangan echo respons, bukan pengosongan isi tersimpan. Gunakan ID/revisi receipt untuk membaca penuh. Unggahan yang dimulai sebelum aksi kosongkan memori tidak boleh commit sesudahnya; sesi upload lama dibatalkan dan stream in-flight ditolak saat commit.

`begin_memory_upload`, `append_memory_upload`, `commit_memory_upload`, `cancel_memory_upload` mengirim satu dokumen sebagai rangkaian chunk UTF-8 maksimal 64 KiB, lalu commit satu revisi atomik. Kepemilikan terikat key; izin/scope diperiksa ulang, offset harus berurutan, retry chunk identik aman. Maksimal delapan sesi, TTL idle 30 menit; bukan upload resumable lintas restart. Receipt commit sukses disimpan dalam sesi, bukan receipt durable `operation_id`. Setelah hasil tidak pasti akibat disk/fsync, periksa catatan sebelum memulai ulang.

Daftar/graph/search menahan preview terbatas, bukan seluruh badan setiap catatan. Pencarian substring/term membaca badan secara streaming dengan state sebesar query; istilah setelah jendela preview tetap dapat ditemukan. Relasi, startup receipt index, health, dan perubahan metadata tidak menahan semua badan riwayat di RAM. Scanning tetap membaca berkas untuk validasi integritas; belum ada indeks pencarian persistent. Pemeriksaan request tetap mempunyai budget entri/metadata/preview dan timeout kooperatif. Seluruh riwayat yang sangat besar dapat melampaui waktu scan; hasil gagal secara eksplisit, bukan dianggap koleksi lengkap. Health memiliki budget inspeksi terpisah dan bisa melaporkan belum lengkap tanpa menandai berkas besar valid sebagai korup.

Kemiripan duplikat bersifat saran dan memakai preview terbatas dokumen yang ada; tidak menjamin pencocokan seluruh file besar. Jangan menggunakannya sebagai alasan meringkas atau menolak penyimpanan penuh. Untuk file editor yang belum dimuat, pemeriksaan kemiripan dilewati dengan penjelasan.

## Backup dan rollback

Revisi immutable masih menyimpan salinan penuh pada setiap perubahan, sehingga riwayat besar meningkatkan kebutuhan disk. Upload MCP dapat sementara memerlukan beberapa salinan di staging/disk; pantau kapasitas dan sisa staging.

**Binary lama tidak memahami V2.** Sebelum deploy, buat backup konsisten saat aplikasi berhenti. Setelah penulisan V2 terjadi, jangan rollback ke binary lama terhadap data aktif. Pilih pembaca yang kompatibel V2 atau pulihkan snapshot lama ke direktori terpisah dan evaluasi kehilangan perubahan setelah snapshot. Jangan menimpa/menghapus data aktif untuk menyembunyikan error. Konfigurasi, akun, key, kategori dan workspace tidak dimigrasi oleh fitur ini.
