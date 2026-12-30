# Frontend Svelte dan distribusi satu binary

## Memory Roots

Halaman Memori di `/` dan `/workspace` membuka Roots. Setiap halaman grafik memuat hingga empat cabang kategori, dengan arsip terpisah bila tersedia. Titik mewakili sampel; panel kiri menampilkan semua hasil yang dimuat (maksimal 500). Pencarian lokal mencakup judul, proyek, cuplikan, sumber, dan status. Gunakan **Daftar** untuk operasi massal dan filter lanjutan admin. Knowledge Graph tetap menampilkan relasi, sedangkan animasi Roots menggambarkan pengelompokan, bukan lalu lintas MCP langsung.

Roots dan latar orbit memakai Three.js yang dikemas Vite dari dependensi lokal. Titik 3D dan sinyal bergerak mengikuti koordinat serat yang digambar sekali per perubahan tata letak atau pilihan. Label tetap berupa tombol HTML. Saat WebGL 2 tidak tersedia, Roots menampilkan peta statis yang tetap bisa dipilih. Untuk memeriksa perubahan, buka kedua dashboard, pilih kategori dan titik, periksa isi serta revisi, pindahkan catatan uji, lalu muat ulang dan cocokkan dengan Daftar. Ulangi dengan workspace lain dan preferensi pengurangan gerakan.

Untuk mencoba tanpa server, buka [demo Three.js](mockups/memona-roots-three.html). Data contoh hanya ada di halaman tersebut dan kembali ke kondisi awal saat dimuat ulang. Bangun ulang demo dari root repositori dengan `node frontend/mockups/roots-three/build.mjs` setelah dependensi frontend tersedia.

## Arsitektur

Source Go dan Svelte berada dalam satu proyek, tetapi dikompilasi oleh tool masing-masing:

```text
frontend/src (Svelte + TypeScript)
    → Vite build
internal/webui/dist (HTML/CSS/JS)
    → go:embed + go build
bin/memona
    → satu proses Go menyajikan dashboard, /api dan /mcp
```

Database, Markdown, konfigurasi runtime dan secret **tidak** dimasukkan ke bundle/binary melalui direktori frontend. Tidak ada perubahan format data atau API pada migrasi ini. Node tidak dibutuhkan di server runtime apabila binary dibangun di mesin lain yang kompatibel.

## Build

Build frontend membutuhkan Node **22.18+ dalam lini 22, atau 24+** dan npm; Node 24 LTS disarankan. Versi Svelte/Vite/TypeScript dipatok di `frontend/package.json` dan transitif di `package-lock.json`. TypeScript 6 dipilih karena sesuai peer dependency svelte-check (bukan TypeScript 7).

Dari root:

```bash
make build
```

Urutannya: `npm ci --ignore-scripts` → type/accessibility check Svelte → Vite build → Go build. `--ignore-scripts` menghindari lifecycle script dependency; paket native opsional Vite tetap dipilih npm untuk platform build. Cache npm/Go berada di `.cache/`, tidak ada instalasi global. `make build` tidak me-restart proses aktif.

Target khusus:

```bash
make frontend-check
make frontend-test
make check
make build-go
```

`make build-go`, `make serve`, dan Go tests memakai `internal/webui/dist` yang tersedia, **tidak membangun Svelte otomatis**. Distribusi `dist` harus disertakan dalam source release untuk mendukung Go-only build. Untuk rilis UI terbaru gunakan `make build`, bukan hanya `go build`. Direktori dist bukan folder runtime yang disajikan dari disk; Go membaca embed.

Vite membersihkan `internal/webui/dist` sebelum setiap build (`emptyOutDir: true`). Dengan begitu aset hash lama tidak menumpuk di Git dan binary embed hanya membawa keluaran build terbaru. Sourcemap production dinonaktifkan. Legacy `internal/webui/index.html`, `app.js`, dan `style.css` dipertahankan sebagai referensi dan tidak di-embed/disajikan.

## Development dua proses

Pilihan paling mendekati production: `make build` lalu jalankan binary dengan konfigurasi development tersendiri.

Untuk hot reload, jalankan backend dengan konfigurasi **data sintetis terpisah**, listener/public URL `http://127.0.0.1:8765`, cookie non-Secure; jangan gunakan direktori data yang sedang dibuka proses lain. Kemudian:

```bash
make frontend-install
make frontend-dev
```

Buka **http://127.0.0.1:5173**, bukan hostname lain. Vite bind loopback dan strictPort; `/api` diproxy ke `127.0.0.1:8765`. Host upstream disesuaikan dan hanya Origin persis `http://127.0.0.1:5173` yang ditulis ulang menjadi Origin upstream. Origin asing tidak ditulis ulang; Go tetap memeriksa Origin, Sec-Fetch-Site, sesi dan CSRF. `/mcp` tidak diproxy karena agen langsung menggunakan Go.

Tidak menambah CORS bebas atau origin development ke backend produksi. Jangan membuka Vite ke LAN/internet. Cookie Secure/konfigurasi HTTPS production tidak kompatibel dengan dev HTTP ini tanpa environment lokal tersendiri; jangan mengubah konfigurasi aktif untuk memaksanya.

## Keamanan dan UI

### Dashboard admin: Soft Neon — Rel + Konstelasi

- Dashboard utama (`/`) dan ruang kerja pribadi/tim (`/workspace`) mengikuti **FZADP v3.8.0**: **`neon-dark-purple-pink`** untuk mode gelap dan **`lembayung`** untuk terang. Keduanya berbagi font lokal Hanken Grotesk (SIL OFL), token warna, pengalih tema, rel desktop, navigasi bawah mobile, dan kontrol formulir. Isi dan izin masing-masing dashboard tetap berbeda.
- Mulai 851 px, navigasi utama menjadi rel ikon 76 px dengan label aksesibel dan tooltip. Pada ≤850 px, navigasi bawah menampilkan Memori, Skill, Graf, dan Lainnya (Proyek, MCP Server, Aktivitas, Penyimpanan, dan Keluar). Pilihan tema gelap, terang, dan sistem disimpan dengan kunci `memona-theme`; tanpa pilihan sebelumnya admin mulai gelap. Dashboard pengguna tetap mengikuti sistem secara bawaan. Tidak ada sesi atau key di `localStorage`.
- Tata letak FZADP **A3 + B1** di desktop: rel ikon, lalu daftar, pembaca, dan Konstelasi dalam tiga kolom mulai 1280 px. Pembaca dan panel dapat menempel saat bergulir jika tinggi layar mencukupi. Pada 641–1279 px, Konstelasi berada di bawah pembaca. Di mobile, **M1 dengan Lainnya + M6**: navigasi bawah dan layar baca tersendiri pada ≤640 px dengan **Kembali ke daftar**. Konstelasi mengikuti pembaca.
- Pil aktif meluncur di navigasi, jenis memori, bagian pembaca, dan pengalih tema. Tema dipasang sebelum mount; klik pengalih membuka tema baru dari posisi tombol bila View Transitions didukung. Token gerak: **120/200/320/480 ms** untuk tekan, umpan balik warna, perpindahan pil, dan masuk halaman. Preferensi reduced motion menghilangkan perpindahan dan memakai fade maksimal 150 ms untuk masuk halaman.
- Header berubah dari padat ke kaca **reguler** setelah gulir melewati 8 px. Kaca **tipis** dipakai pada rel, **reguler** juga pada navigasi bawah, dan **tebal** pada lapisan yang mengambang seperti menu, dialog, dan kalender. Campuran warna permukaan tipis/reguler/tebal: **62/78/90%** (terang) dan **70/84/92%** (gelap). Reduced transparency memakai permukaan padat.
- Select dan checkbox tetap native, dengan fallback select bawaan di browser tanpa `base-select`. Kalender menerima ketikan `hh/bb/tttt` dan menyediakan grid keyboard (panah, Home/End, PageUp/PageDown, Enter, Escape); di layar sempit kalender muncul dari bawah. Filter daftar admin dan tanggal kedaluwarsa kunci admin maupun pengguna tetap menerima tanggal ISO, tanpa perubahan kontrak API.
- Pembaca memakai detail admin dan Markdown aman yang sama dengan dialog graf, bukan salinan data. **Isi** menampilkan catatan. **Modifikasi** di samping navigasi Isi/Riwayat/Relasi membuka modal editor dokumen besar (layar penuh pada ponsel); akses juga tersedia melalui **Metadata & tindakan**. Aksi pengelolaan lainnya tetap di bagian metadata atau tombol tiga titik pada mobile. **Riwayat** menampilkan perbandingan, paging, dan pemulihan isi skill sebagai draf. **Relasi** menampilkan grup referensi serta pengaturan ringkasan/relasi. Konstelasi merangkum maksimal delapan referensi unik dari respons yang sama dengan tautan ke daftar relasi jika lebih banyak; **Jejak revisi** tetap di tiga revisi terbaru saat halaman riwayat diganti. Kontrak server masih membatasi relasi pada proyek yang sama; aksen khusus lintas proyek hanya berlaku jika referensi tersebut tersedia pada respons.

### Fitur dan kontrak yang dipertahankan

- Daftar **Kunci akses** admin dan **Kunci MCP** workspace menyembunyikan key yang sudah dicabut, tanpa menghapus data, audit, atau mengubah kuota key. Tampilan berupa baris nama dengan status **Aktif/Nonaktif** di kanan; nonaktif berarti kedaluwarsa/tanggal tidak valid, bukan deteksi koneksi klien. Klik baris admin membuka detail dan konfirmasi pencabutan yang sama; baris workspace dapat diperluas untuk detail serta aksi cabut. Token, scope, izin, dan validasi backend tidak berubah. Fixture `frontend/tests/keys-preview.html` memakai data sintetis saja.

- Histori detail dashboard memuat **20 revisi per halaman** (lebih lama/terbaru), mengganti halaman agar konten tidak terus menumpuk. Diff hanya membandingkan revisi di halaman yang sama. Detail legacy tanpa `?history=paged` tetap kompatibel. Store masih memvalidasi semua revisi untuk mendeteksi korupsi; pagination bukan optimasi seluruh scan.
- Untuk skill nonarsip, riwayat menawarkan **Salin isi revisi … ke draf baru** dengan konfirmasi dan expected_revision. Hanya judul/isi/sumber disalin; relasi saat ini dipertahankan, histori tidak ditimpa, publikasi tidak otomatis. Hasil mutasi ambigu harus diperiksa dahulu sebelum retry karena endpoint ini tidak memakai operation_id.

- Editor create/revise menyediakan **Periksa catatan serupa** (di **Properti catatan** pada modal dokumen): request POST admin+CSRF hanya saat diminta, maksimum 10 metadata kandidat satu proyek, exclude ID yang diedit. Skor kemiripan leksikal bukan probabilitas duplikat. Tidak merge atau memblokir save; hasil lama tidak ditampilkan setelah teks berubah. Tidak ada kirim ke layanan eksternal. Ranking query dashboard kini sama dengan MCP: hasil substring utuh dipertahankan bila ada, fallback token jika kosong, lalu bobot judul > konten > sumber. Daftar tanpa query mempertahankan urutan sebelumnya dan filter arsip tetap tersedia.

- **Graf `3d-force-graph`:** renderer memakai [vasturiano/3d-force-graph](https://github.com/vasturiano/3d-force-graph), bukan renderer Three.js custom. Versi dipatok `3d-force-graph@1.80.1`, `three@0.186.1`, dan dev `@types/three@0.186.0`; lifecycle install script dimatikan. `ThreeGraphCanvas.svelte` memuat renderer dinamis dan menyalin data sebelum simulasi d3. Node berwarna menurut jenis, ringkasan diperbesar, dan supersedes berwarna oranye. Panah tampil saat node disorot. Tooltip HTML bawaan dinonaktifkan; label di-escape Svelte. Wrapper memakai CSS lokal agar tidak bergantung pada style yang disisipkan library; lihat hasil uji CSP di bawah. Klik node membuka dialog dengan isi memori sebelum metadata dan menjeda graf. Pencarian menyediakan alternatif keyboard; WebGL yang gagal menampilkan pemilih memori. Tombol panah menggeser kamera, Shift+panah memutar, +/− mengubah zoom, dan 0 mereset tampilan.

  Orbit/zoom/pan dan drag node tersedia. Kualitas adaptif: >100 node ATAU >300 relasi mengaktifkan mode Ringan (DPR1, nodeResolution6, simulasi60 tick/1800ms), lainnya DPR maksimal1.5, nodeResolution12, simulasi120 tick/3000ms. Seluruh relasi memakai linkWidth0 (Three.Line), tanpa kurva kecuali self-loop; panah hanya untuk hubungan node hover/selected, warna tetap membedakan supersedes. Label default active saja; opsi label terdekat maksimal24 pada Ringan atau48 pada normal, scheduler trailing timer+RAF maksimal12.5/20Hz dan semua pekerjaan pending dibatalkan saat dispose. Tidak memproyeksikan semua500 label per tick. Reduced-motion memakai seed layout statis yang sudah dihitung, tanpa warmup d3 tambahan atau drag node; tidak ada auto-rotasi atau partikel berjalan. Jeda menghentikan render/interaksi kanvas; pilihan pencarian/tombol buka tetap tersedia. Halaman tersembunyi dijeda dan resource dilepas saat unmount. Loop render library tetap aktif saat tidak dijeda, meskipun force engine sudah dingin; bukan klaim render-on-demand. Maksimal 500 node visual (layout awal dibatasi sekitar2 juta interaksi pasangan), DPR adaptif, posisi tidak dipersistenkan dan kedalaman bukan hierarki. Tidak memakai CDN, jsonUrl atau layanan eksternal pada runtime. Test helper/layout bukan bukti rendering/gesture GPU; lihat hasil Chromium dan batas cakupan di bawah. Warning ukuran chunk Vite tetap dilaporkan, tidak disembunyikan dengan menaikkan threshold.

- **Riwayat iterasi graph bergaya Obsidian (sebelum Three.js):** kanvas polos tanpa inspector permanen, node titik abu-abu (warna jenis opsional), garis lurus tipis, hover lingkungan dan label mengikuti zoom. Node dapat ditarik; helper `graph-physics.ts` menjalankan pegas/gaya tolak dengan jeda, reduced-motion, batas 600 langkah per restart dan cleanup saat unmount. Wheel zoom berjangkar posisi kursor. Panel detail/pengaturan muncul atas permintaan; arah relasi ada pada inspector/daftar teks. Posisi tidak dipersistenkan. Ini implementasi terinspirasi pola interaksi, bukan salinan engine Obsidian atau klaim kesetaraan visual. Acceptance browser masih pending; catatan implementasi statis sebelumnya di bawah menggambarkan tahap terdahulu.

- **Riwayat Knowledge Graph sebelum Three.js:** menggantikan tampilan kartu graf melalui `KnowledgeGraph.svelte` dan helper `knowledge-graph.ts`, tanpa dependency baru atau perubahan endpoint. Layout force-relaxation deterministik dibatasi 100 node, memprioritaskan ringkasan dan node dengan derajat terbesar dalam hasil yang dimuat. Anchor proyek hanya memengaruhi posisi; tidak membuat relasi tersirat. Filter jenis/relasi, inspector node, sorotan tetangga, fokus satu-hop, pan/zoom/reset dan daftar teks tersedia. Daftar teks mencakup hasil yang dimuat, bukan seluruh penyimpanan jika server membatasi hasil. Acceptance visual/keyboard/touch browser tetap belum dilakukan. Komponen `Graph.svelte` lama dipertahankan sebagai referensi, tidak dipakai oleh App.

- Kartu/detail key menampilkan identitas audit dan operasi memory/skill terakhir yang ditemukan dalam **200 event audit terbaru**. Endpoint `/api/key-usage` hanya admin; tidak mengirim token atau target catatan. Ini bukan last-use seluruh histori, status online, atau verifikasi aplikasi/perangkat. Jika kosong, UI tidak menyebut key belum pernah dipakai.

- Menu **Proyek** mengelola metadata registry lewat `/api/project-registry`: slug tetap, nama, deskripsi, alias dan arsip/pemulihan. Arsip metadata tidak mengubah catatan/key. Server tidak mengakses referensi lokasi. Edit memakai optimistic revision; konflik mempertahankan isian dan meminta reload.
- **Panduan integrasi** di MCP Server menyediakan snippet OpenCode V2/Hermes dengan placeholder environment, bukan token literal. Versi/profil hanya catatan lokal memori halaman. Pilihan proyek membantu form key, tanpa mengganti scope server. Tidak ada pengeditan konfigurasi klien otomatis.
- **Rotasi key** mengingat ID lama/pengganti selama halaman terbuka, meminta konfirmasi pengganti sudah diuji, lalu konfirmasi revoke lama. Ini pernyataan operator, bukan telemetry koneksi; last-use/online tidak dikarang. Token tetap sekali tampil dan tidak disisipkan ke snippet.

- Dashboard pengguna menampilkan halaman masuk dengan jalur Google yang sama dan Knowledge Graph untuk workspace terpilih. Graph memakai komponen renderer admin dalam mode scoped tanpa pemilih proyek/arsip; server memeriksa keanggotaan dan hanya mengirim catatan aktif workspace itu. Klik node memuat detail lewat API pengguna. Uji browser nyata untuk login, WebGL/CSP, mobile, keyboard, light/dark masih diperlukan; build/tes helper bukan acceptance visual.
- Cookie HttpOnly dan CSRF tetap diatur Go; frontend tidak menyimpan sesi/key di localStorage.
- Token key baru hanya ada dalam memori UI, dibersihkan saat keluar/sesi habis/ditutup. Navigasi keluar dari halaman key meminta pengguna menyimpan token dahulu.
- Respons request yang datang setelah logout ditolak melalui generation guard; daftar/detail juga memiliki request guard agar respons lama tidak menimpa pilihan baru.
- HTML Markdown hanya dari renderer Go goldmark safe mode; source mentah tidak diberikan ke `{@html}`. Field lain di-escape Svelte.
- Pembaca admin menyediakan **Pratinjau / Sumber Markdown** serta unduhan revisi lengkap. Frontmatter di awal dokumen (`---` hingga `---`/`...`) disajikan sebagai metadata YAML yang dapat dibuka/tutup; tidak ditafsirkan atau dijalankan. Tabel, coretan dan task list dirender lewat ekstensi goldmark yang sudah tersedia. HTML mentah tetap dinonaktifkan. Penyajian tidak mengubah isi/revisi tersimpan; pratinjau panjang tetap dibatasi dan diberi pemberitahuan.
- Editor Markdown bersama untuk admin/pengguna memakai font monospace, tombol judul/tebal/daftar/blok kode, bungkus baris dan perluas area tulis. Ini editor teks ringan, bukan WYSIWYG atau eksekutor HTML/JavaScript; tidak ada dependency tambahan. Editor memuat isi lengkap sebelum revisi, bukan menyimpan pratinjau terpotong. Pembaca workspace pengguna tetap menampilkan teks asli; pilihan pratinjau baru berlaku untuk pembaca admin.
- Modal **Modifikasi** pada pembaca admin memakai kanvas berfont dokumen dengan judul dan isi yang langsung dapat disunting, toolbar Markdown, properti sumber/status terlipat, dan Simpan/Batal yang tetap terlihat saat menggulir. Isi lengkap dimuat dari revisi yang dipatok sebelum editor aktif; hasil terlambat setelah tutup tidak membuka editor kembali. Gagal muat menyediakan coba lagi; gagal simpan mempertahankan draf selama modal terbuka. Tombol tutup/Batal/Escape meminta konfirmasi jika ada perubahan; keluar/reload memakai peringatan browser bila didukung. Tidak ada autosave, penyimpanan draf di browser, atau perubahan format Markdown. Skill aktif tetap disimpan sebagai draf; project/jenis, metadata review, dan relasi tidak diedit lewat kanvas ini. Dashboard workspace tetap memakai alur edit tersendiri.
- Mode **Dokumen** di modal Modifikasi menampilkan tabel pipe Markdown sebagai tabel dengan sel judul/isi yang bisa diedit, alignment kolom, serta **Tambah baris / Tambah kolom**. Tab mengikuti urutan sel; tabel lebar menggulir horizontal di dalam pembungkusnya. **Sumber Markdown** tetap tersedia untuk teks lengkap. Mengubah sel mengganti rentang sel itu saja, bukan menserialisasi ulang seluruh dokumen; pipe literal di-escape, Markdown/HTML dalam sel tetap teks aman. Blok kode fenced/indentasi dan frontmatter tidak diubah menjadi tabel. Tabel tidak beraturan, konstruksi bersarang, atau tabel terlalu besar tetap berupa teks; batas visual 2.000 sel per tabel/4.000 sel per dokumen tidak memotong isi tersimpan. Ini editor tabel ringan, bukan editor rich-text penuh; tidak ada dependency baru.
- CSP backend tetap `script-src 'self'`, `style-src 'self'`, tanpa unsafe-inline/eval. Ikon memakai SVG lokal; animasi memakai stylesheet, bukan inline style.
- `/` membuka dashboard admin (login kata sandi bila belum masuk), dengan tautan ke `/workspace` untuk Google, memori pribadi, dan tim. Callback Google tetap `/auth/google/callback` dan meneruskan pengguna ke `/workspace`. `/admin`, `/admin/`, dan `/admin.html` mengembalikan 404 tanpa redirect, begitu pula rute lama `/user`. Hanya halaman yang diizinkan dan aset embed `/assets/` yang disajikan; tidak ada akses direktori source/data atau fallback SPA untuk API/URL tak dikenal.
- Menu **MCP Server** menampilkan endpoint konfigurasi server dan pengelolaan key melalui modal. Endpoint tidak mengandung key. Operasi key tetap create/read/revoke; membuat pengganti tidak mencabut key lama otomatis, dan tidak ada edit izin/hard delete baru.
- Menu **Penyimpanan** menampilkan laporan read-only admin dari `/api/storage-health`: kapasitas, integritas Markdown, staging, kegagalan write proses. Hasil lama dibersihkan saat refresh/logout/pindah menu; tidak ada polling, auto-repair atau penyimpanan laporan di browser. Hasil tidak lengkap/error tidak disebut sehat. Lihat [batas diagnostik](storage-health.md).
- Animasi menghormati `prefers-reduced-motion`.
- Detail memori menampilkan ringkasan proyek, terkait/menggantikan serta backlink dirujuk/digantikan oleh; tombol referensi membuka detail target. Form relasi menerima ID dalam proyek yang sama dan konfirmasi dampak supersedes. Penyimpanan memakai CSRF dan `expected_revision`. Histori menampilkan metadata per revisi. Skill aktif kembali draft jika metadata direvisi. Lihat [relasi](memory-relations.md).

## Verifikasi Soft Neon — 1 Desember 2026

- Verifikasi awal menguji dashboard admin sebelum dipindah ke `/`. Chromium headless membuka binary Go yang meng-embed hasil Vite, dengan listener loopback serta penyimpanan dan data sintetis, tanpa respons API tiruan. Pada 11 lebar dari 360 sampai 1440 px di kedua tema, pembaca tidak meluber horizontal. Mode sistem ikut berubah ketika preferensi browser berubah.
- Lulus: login/logout admin, pencarian serta filter proyek/jenis, fokus saat membuka dan kembali dari pembaca mobile, menu **Lainnya**, penelusuran dan penyimpanan relasi, paging serta diff revisi, pemeriksaan duplikat, buat/edit/arsip/pulihkan catatan, dan publikasi serta pemulihan isi skill ke draf. Proyek, MCP Server, Aktivitas, dan Penyimpanan dibuka lewat navigasi mobile.
- Graf admin diuji dengan WebGL perangkat lunak Chromium: pencarian, klik node langsung ke dialog isi, penutupan dengan Escape, filter dengan fokus kembali, kontrol zoom/reset, jeda saat dialog terbuka, perubahan tema/reduced motion, dan pemilih catatan setelah context loss. CSP tetap `style-src 'self'`: Chromium melaporkan style opsional dari library graf yang diblokir, tetapi kanvas serta dialog tetap berfungsi.
- Pembaruan FZADP v3.8.0: render pembaca diperiksa pada 1440, 1024, dan 390 px dalam dua tema dan dibandingkan dengan mockup. Chromium juga menguji tiga mode tema dan `aria-pressed`, persistensi setelah reload, kaca header setelah gulir, fallback transparansi padat, select terbuka, validasi input tanggal, perpindahan fokus kalender, serta penyimpanan kedaluwarsa kunci sintetis sampai akhir hari lokal.
- Pada verifikasi awal, cakupan dashboard pengguna hanya halaman masuk. Login Google sungguhan, alur lintas OpenCode–Hermes, penggunaan GPU fisik, pinch/drag pada perangkat sentuh, dan audit pembaca layar penuh tidak diuji. Ini bukan verifikasi deployment production.
- Setelah pemindahan rute, Chromium mengulang alur admin di `/`, memeriksa 404 pada ketiga bentuk URL admin lama, serta menguji tautan tim dan preferensi tema lintas halaman. Navigasi graf, kalender kunci, tim, dan logout di `/workspace` diuji dengan respons API sintetis; tes Go terpisah menguji callback Google dengan penyedia sintetis dan memastikan sesi pengguna tidak bisa membuka API admin.

## Verifikasi pembaca/editor Markdown — 2 Desember 2026

- `npm test`: 83 tes lulus, termasuk format Markdown dan kontrak safe-rendering graf. Setelah perbaikan offset awal baris, enam tes pembaca/editor/graf terkait diulang dan lulus. `npm run build`: check Svelte tanpa error/warning, Vite selesai; warning chunk renderer graf >500 kB tetap ada.
- Tes Go terarah `TestNoteMarkdown|TestFullContent|TestEditor` lulus; `TestNoteMarkdown` juga lulus dengan race detector. `go vet ./internal/server` dan build Go dengan dist terbaru lulus. Suite Go penuh tidak diulang untuk perubahan presentasi ini.
- Fixture Svelte dengan data sintetis diperiksa lewat browser pada viewport desktop 1127 px dan frame 390/768/1024 px dalam tema terang/gelap; tidak ditemukan overflow horizontal halaman. Diperiksa: metadata awal tertutup, tabel, blok kode, pengalih sumber, format tebal beserta seleksi/fokus kembali, bungkus baris, perluas editor, dan target tombol mobile 44 px. Ini bukan acceptance login/simpan lengkap pada deployment atau audit pembaca layar.

## Verifikasi modal Modifikasi — 3 Desember 2026

- Pembaruan tabel: 27 tes terarah editor/tabel/Markdown/isi lengkap/modal/graf lulus dan Svelte 0 error/warning. Browser fixture memeriksa edit sel berisi pipe/Unicode, tambah baris/kolom beserta fokus, pindah Dokumen/Sumber, serta simpan sintetis dengan jumlah byte utuh. Frame 375/390/768/1024 px pada kedua tema tidak meluber horizontal; tabel di ponsel menggulir di dalam pembungkus dan tinggi sel ≥48 px. Screenshot tabel desktop ditinjau. Ini bukan uji mutasi catatan production atau keyboard virtual perangkat fisik.

- 25 tes terarah modal/editor, isi lengkap, Markdown, graf, metadata dan validasi revisi lulus; pemeriksaan kontrak/kompilasi tidak dianggap tes DOM. `npm run build` selesai dengan Svelte 0 error/warning; peringatan lama chunk renderer graf >500 kB tetap ada. Build Go dengan dist terbaru lulus.
- Browser pada fixture Svelte sintetis: isi 121.915 byte dimuat melalui empat halaman, penanda akhir tetap tersedia, dan penyimpanan sintetis mempertahankan jumlah byte. Judul langsung dapat disunting. Escape dengan perubahan meminta konfirmasi; lanjut menulis mempertahankan teks. Gagal simpan mempertahankan judul/isi dan memfokuskan pesan error. Gagal muat tidak membuka textarea dan dapat dipulihkan lewat Coba lagi. Editor di atas dialog detail dapat ditutup tanpa menutup detail di belakangnya.
- Frame 375×812, 390×844, 768×1024, 1024×768 dan 844×390 diperiksa di tema terang/gelap: tidak ada overflow horizontal modal, Simpan/Batal tetap terlihat setelah gulir, target kedua tombol minimal 44 px. Screenshot desktop dan ponsel ditinjau. Ini bukan pengujian keyboard virtual/perangkat sentuh fisik atau audit pembaca layar.
- Belum menguji penyimpanan modal baru terhadap backend autentikasi nyata atau deployment production; fixture tidak mengakses data aktif. Alur workspace, pemasangan PWA dan acceptance lintas aplikasi tidak termasuk pengujian ini. Deployment memerlukan persetujuan terpisah.

## Matriks acceptance graph 3D

Gunakan daftar ini untuk melengkapi cakupan di atas pada build baru dan data sintetis (jangan menyimpulkan dari helper test):

1. Buka Graph pada light/dark, uji hover/select, drag node, orbit latar, zoom/pinch, semua tombol kamera serta reset.
2. Uji filter proyek/jenis/relasi/arsip melalui toolbar/popover, node terisolasi/siklus dan arah related_to/supersedes. Perubahan filter tidak boleh membuka memori lain atau mengubah data tersimpan.
3. Periksa judul berisi `<img onerror=...>` tampil sebagai teks, tidak menjadi HTML tooltip; tidak ada request CDN/data eksternal. CSP harus tetap sama; catat warning style-injection upstream terpisah dari kegagalan graph.
4. Jeda/lanjutkan, pindah tab (visibility), reduced-motion sejak awal dan saat berubah, lalu pindah menu/logout. Periksa RAF/observer/konteks GPU tidak tertinggal setelah unmount.
5. Uji keyboard dan pembaca layar melalui pilihan hasil pencarian, ukuran375px dan label panjang. Popover harus bisa ditutup dengan Escape; fokus tidak tersembunyi. Klik node membuka isi dialog; tutup dialog kembali ke konteks graph.
6. Nonaktifkan WebGL/simulasikan context loss: fallback harus muncul dan pemilih memori/detail tetap bisa dipakai. Build/smoke HTTP tidak membuktikan skenario ini.

## Update production

Untuk manifest, ikon, service worker, tombol pemasangan, batas offline dan hasil verifikasi PWA, lihat [PWA Memona](pwa.md). Vite dev tidak mendaftarkan worker otomatis; pengujian registrasi memakai binary dengan dist production serta data sintetis tersendiri.

Bangun dan uji binary dahulu. Pergantian binary/service dan restart produksi adalah langkah deployment terpisah yang memerlukan persetujuan. Data persisten di luar binary tidak ditimpa oleh build; ini bukan pengganti backup. Jangan menjalankan dua proses pada direktori data yang sama. Simpan versi binary sebelumnya dan tinjau kompatibilitas data sebelum rollback.
