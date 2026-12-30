# PWA Memona

Memona dapat dipasang sebagai aplikasi web dengan ikon di layar utama/desktop dan jendela **standalone**. Ini tetap aplikasi web yang mengakses server yang sama, bukan APK atau aplikasi native baru. Tidak menambah dependency, CDN, push notification, atau sinkronisasi latar belakang.

## Syarat dan pemasangan

1. Build UI dan Go terbaru, lalu sajikan lewat **HTTPS dengan sertifikat tepercaya**. Localhost/`127.0.0.1` juga mendukung secure context untuk development. `http://192.168.x.x`, termasuk HTTP melalui IP Tailscale, **tidak memenuhi syarat pemasangan/service worker**. Jangan memakai flag browser yang melemahkan keamanan.
2. Buka Memona, pilih tombol **Aplikasi** pada halaman login atau header dashboard. Jika browser menyediakan prompt, pilih **Pasang Memona**. Jika tidak, gunakan menu browser **Pasang aplikasi / Tambahkan ke layar utama**.
3. Di iPhone/iPad gunakan Safari → Bagikan → Tambahkan ke Layar Utama. Dukungan serta label menu bergantung versi browser/OS.

Manifest memakai identitas dan start URL `/`, scope `/`. Peluncuran biasa menuju dashboard admin, dengan tautan ke ruang pribadi/tim. Shortcut manifest menyediakan `/` dan `/workspace` bila OS mendukung shortcut. Dua dashboard berbagi satu instalasi dan satu service worker, tetapi sesi, pemeriksaan keanggotaan, dan endpoint pengguna/admin tidak berubah. Instalasi tidak otomatis login atau memberikan izin baru. Login Google tetap memakai konfigurasi OAuth server yang sudah ada.

Menyiapkan domain, reverse proxy, TLS, dan deployment merupakan pekerjaan terpisah yang memerlukan persetujuan; fitur ini tidak mengubah konfigurasi server aktif.

## Batas offline dan keamanan

- Hanya empat sumber publik yang diprecache: `/offline.html`, `/pwa/offline.css`, `/pwa/offline.js`, dan `/pwa/icon-192.png`. Pengambilan saat instalasi memakai `credentials: omit`, `cache: no-store`, dan menolak redirect.
- Navigasi GET ke `/`, `/index.html`, `/workspace`, dan `/workspace/` memakai jaringan; jika **fetch gagal karena jaringan**, tampil halaman tidak terhubung dengan tombol **Coba lagi**. HTTP 401/403/500/502/503 tetap diteruskan apa adanya, bukan dianggap offline atau diganti halaman login palsu.
- Tidak ada cache dashboard HTML/JavaScript, isi memori, histori, unduhan, API, MCP, endpoint autentikasi, atau request mutasi. URL dengan query, Authorization atau Range dilewati tanpa intersepsi. Tidak ada penyimpanan formulir, antrean mutasi atau background sync. Cookie sesi normal browser tetap berlaku; pernyataan “tidak disimpan untuk offline” bukan berarti cookie autentikasi dinonaktifkan.
- Halaman offline bukan editor dan tidak menyediakan akses catatan. Halaman yang sudah terbuka dapat tetap berisi data di RAM; jangan menganggap hilang koneksi menghapus tampilan atau otomatis logout.
- Manifest, worker, halaman offline dan ikon disajikan dari embed Go melalui allowlist eksplisit. CSP/Host/Origin/CSRF/cookie tetap sama, termasuk `Cache-Control: no-store` dan `nosniff`. Pengecualian penyimpanan Cache API hanya dibuat worker untuk empat file publik di atas.

## Pembaruan dan build

- Source: `frontend/public/manifest.webmanifest`, `frontend/public/sw.js`, `frontend/public/offline.html`, `frontend/public/pwa/*`, dan `frontend/src/lib/pwa.ts`.
- Vite memberi versi cache berdasarkan SHA-256 worker serta seluruh file offline. Perubahan konten menghasilkan versi worker baru. `emptyOutDir: false` dipertahankan; aset hasil build lama tidak dibersihkan otomatis.
- Registrasi hanya pada build production dalam secure context, dengan `updateViaCache: none`. Vite dev tidak mendaftarkan worker otomatis.
- Tidak memakai `skipWaiting`, `clients.claim`, atau reload otomatis: pembaruan tidak menginterupsi editor. Bila pembaruan menunggu, dialog meminta pengguna menyimpan pekerjaan, menutup **semua** tab/jendela Memona, lalu membuka ulang. Aktivasi hanya membersihkan cache publik Memona dengan prefix `memona-public-offline-`; tidak menyentuh cache aplikasi lain.
- SVG memakai mark Memona yang sudah ada. PNG 192/512, maskable 512 dan Apple touch 180 disertakan di source/build. `scripts/pwa-icons.py` mendokumentasikan rendering stdlib tanpa download; menolak overwrite ikon yang sudah ada.

Build: `make build` (atau `npm run build` di `frontend/`, lalu `make build-go` bila dependency lokal sudah tersedia). Aset PWA ikut dalam binary; Node tidak dibutuhkan pada server runtime. Untuk menghapus instalasi gunakan fasilitas browser/OS; menghapus aplikasi bukan penghapusan akun/data server. Rollback binary tidak otomatis menghapus service worker pada browser, sehingga versi lama harus tetap menyajikan rute publik offline yang dibutuhkan atau browser perlu membersihkan data situs secara sadar setelah pekerjaan disimpan.

## Verifikasi — 2 Desember 2026

- **88 tes frontend lulus**, termasuk lima tes PWA: manifest/PNG, daftar cache publik, jalur network/fallback, bypass private/API/mutasi/query, serta pembersihan cache terbatas.
- `npm run build` lulus dengan Svelte 0 error/0 warning. Warning chunk graf >500 kB yang sudah ada tetap dilaporkan. Build Go, tes terarah `TestPWA|TestDashboardBuiltAssets|TestDashboardRejects|TestDashboardDoesNotFallback`, race test PWA/batas API, dan vet server lulus. Suite Go penuh tidak diulang.
- Binary Go dengan data sintetis di listener loopback diuji melalui browser: manifest terbaca, worker aktif scope `/`, request API tanpa sesi tetap 401, dan Cache Storage tepat berisi empat file publik tanpa data privat. Navigasi kedua dikontrol worker. Dialog pemasangan nyata membuka/tutup dan mengembalikan fokus ke pemicu.
- Fixture dialog sintetis diperiksa pada frame 390/768/1024 px dalam dua tema tanpa overflow horizontal. Petunjuk HTTP LAN diperiksa. Prompt instalasi OS serta login Google dalam aplikasi terpasang belum diuji di perangkat Android/iOS/desktop sungguhan.
- Uji mematikan **server fixture** menghasilkan HTTP 502 dari proxy browser harness, bukan kegagalan fetch jaringan; sesuai kontrak respons itu tidak diganti fallback. Jalur fallback offline sudah diuji otomatis dengan kegagalan fetch, tetapi acceptance mode pesawat/perangkat nyata dan lifecycle pembaruan antardua versi masih pending. Ini bukan bukti deployment server aktif.
