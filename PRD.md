# PRD — Living Memory: Liquid Neural Network (Memona)

Status: **Draft, menunggu persetujuan.** Dokumen ini adalah pedoman produk dan teknis. Tidak ada implementasi yang boleh dimulai sebelum PRD disetujui.

---

## 1. Executive Summary

Living Memory adalah mode visualisasi baru di dashboard Memona yang menampilkan setiap catatan Markdown sebagai satu node 3D. Node dan relasinya dirender sebagai jaringan cairan organik yang glossy, kental, dan hidup (terinspirasi karakteristik cairan symbiote, **tanpa** karakter, wajah, mata, atau mulut).

Mode ini menggantikan atau menjadi alternatif Ocean View (`KnowledgeGraph.svelte` + `OceanCanvas.svelte`) dan memakai kontrak data yang sudah ada: `GraphData { nodes, edges, truncated }`, `Note`, `Connections`. Rendering memakai Three.js (sudah menjadi dependency, `three@0.186.1`) dengan fallback Canvas 2D.

Prinsip utama:

1. **1 catatan = 1 node.** Tidak ada node dekoratif yang menyerupai memori.
2. **Relasi hanya dari data.** Liquid connection hanya dibuat dari `related_to` dan `supersedes` (serta backlink turunannya). Tidak ada koneksi acak.
3. **Biaya rendering terkendali.** Instancing, LOD, dan budget per perangkat; tidak ada mesh/material per node.
4. **Workflow tetap utuh.** Search, buka detail Markdown, filter proyek/jenis/arsip, zoom/reset, touch, keyboard, dan fallback tetap berfungsi.

## 2. Product Vision

Pengguna merasa seluruh memorinya adalah satu organisme digital yang hidup: catatan bernapas, relasi mengalir seperti cairan kental, dan sentuhan pengguna menimbulkan riak yang perlahan kembali normal. Keindahan visual tidak boleh mengorbankan kejujuran data: apa yang terlihat terhubung memang terhubung di penyimpanan.

### Pemetaan konsep prompt ke Memona

| Konsep prompt | Realitas Memona | Keputusan |
|---|---|---|
| File `.md` | Revisi immutable di `data/notes/<id>/NNNNNN.md`; satu catatan bisa punya banyak revisi | **1 node = 1 note ID (revisi terbaru)**, bukan 1 file revisi |
| Markdown file discovery | Frontend tidak membaca filesystem; data lewat API graph | Discovery = endpoint graph yang sudah ada; tidak ada scan filesystem dari browser |
| File path | Path internal server | Tampilkan **ID + proyek + revisi**, bukan path absolut server (hindari kebocoran struktur server) |
| Category | `project`, `kind`, `category` (dikelola user di dashboard) | Filter utama: proyek & jenis; `category` sebagai filter sekunder bila tersedia |
| Tags | Belum ada field tag | Di luar MVP; tidak dikarang |
| Internal links / backlinks | `related_to`, `supersedes`, `referenced_by`, `superseded_by` | Dipakai sebagai relasi eksplisit |
| Shared keywords / metadata | Belum ada indeks; pencarian = substring scan | Fase 5, hanya sebagai “saran” yang dibedakan visual, bukan relasi |
| Favorites | Tidak ada | Di luar MVP (perlu keputusan produk + penyimpanan) |
| Created/Updated date | `created_at`, `updated_at` | Ditampilkan di panel |

## 3. Product Goals

| Goal | Metrik terukur |
|---|---|
| G1 Kejujuran data | 100% node ↔ note ID; 100% connection ↔ edge API (diuji otomatis) |
| G2 Pengalaman hidup | Idle animation berjalan tanpa input; nonaktif saat `prefers-reduced-motion` |
| G3 Navigasi cepat | Search → kamera fokus ke node < 600 ms animasi; klik node → detail terbuka |
| G4 Performa realistis | Target FPS per tier (Bagian 14), diverifikasi di perangkat nyata, bukan diklaim |
| G5 Tidak merusak workflow | Seluruh test frontend lama tetap lulus; Ocean View dapat dipilih kembali selama transisi |

Non-goals: fluid simulation fisik akurat (Navier–Stokes penuh) di MVP, penyuntingan graph secara visual (drag membuat relasi), editing Markdown di panel 3D.

## 4. Target Users

1. **Admin Memona** — mengelola banyak proyek, butuh melihat struktur pengetahuan dan relasi supersedes.
2. **Anggota workspace** — mode scoped (`/workspace`), hanya catatan aktif workspace-nya.
3. **AI agent operator** — memeriksa hasil tulisan agent (MCP) dan relasinya secara visual.

Perangkat: desktop/laptop (utama), tablet, smartphone Android (perlu acceptance fisik).

## 5. Core User Experience

1. Buka Memori → jaringan liquid muncul dengan animasi “growth” singkat (≤1,2 s, dilewati bila reduced-motion).
2. Idle: node bernapas, cairan mengalir di koneksi, micro particles melayang.
3. Hover/tap node → node membesar halus, tendril tetangga menegang/bercahaya, label muncul.
4. Klik/tap → Memory Detail Panel terbuka di samping/bottom sheet; visualisasi tetap terlihat dan fokus ke node.
5. Search → hasil dipilih → kamera terbang ke node, tetangga satu-hop disorot.
6. Tutup panel → kembali ke kondisi sebelumnya dengan pemulihan elastis.

## 6. Functional Requirements

Setiap requirement memiliki ID untuk dirujuk test dan acceptance.

### FR-1 Markdown discovery
- Sumber: endpoint graph admin & workspace yang sudah dipakai `KnowledgeGraph.svelte` (respons `GraphData`).
- Respek batas server (maks 500 node visual saat ini) dan flag `truncated`; UI wajib menampilkan “Menampilkan N dari lebih banyak memori” bila `truncated=true`.
- Tidak boleh menambah endpoint yang membaca filesystem langsung dari browser.

### FR-2 Markdown parsing
- Parsing Markdown penuh hanya saat detail dibuka (endpoint detail sudah mengembalikan `html` tersanitasi). Visualisasi tidak mem-parse konten.
- Preview konten memakai `html` dari server; jangan render Markdown mentah sebagai HTML di client.

### FR-3 Metadata extraction
- Node memakai field `GraphNode`: `id, project, kind, title, status, archived, is_project_summary, updated_at, revision`.
- Field tambahan (mis. `created_at`, `category`, jumlah relasi) hanya ditambahkan ke API bila dibutuhkan dan disetujui; perubahan API wajib disertai test Go.

### FR-4 Node generation
- Satu instance per node di `InstancedMesh`/`Points`, dipetakan dengan `Map<noteID, instanceIndex>` stabil.
- Ukuran: `base × (summary ? 1.55 : 1) × (1 + 0.12·log2(1+degree))`, dibatasi agar tidak overlap (gunakan logika spacing seperti `oceanSpacing`).
- Warna/aksen berdasarkan `kind`/status (Bagian 8). Arsip: redup dan desaturasi.

### FR-5 Relationship detection
- Edge = `GraphEdge` dari API (`related_to`, `supersedes`). Edge dengan ujung di luar node yang dimuat diabaikan dan dihitung sebagai “relasi tersembunyi” di panel.
- Duplikat arah berlawanan untuk `related_to` digabung menjadi satu connection visual; `supersedes` tetap berarah.
- **Dilarang** menambah koneksi dari kesamaan proyek, keyword, atau kedekatan posisi.

### FR-6 Liquid connection generation
- Tiap edge → satu tube curve (lihat Bagian 9/13). Ketebalan: `related_to` normal, `supersedes` lebih tebal dengan aliran searah dan aksen ungu.
- Ujung tube melebur ke node melalui “neck” (lihat 13.3).
- Jumlah connection yang dirender penuh dibatasi budget tier; sisanya LOD garis tipis.

### FR-7 Node selection
- Raycast terhadap bounding sphere instance (CPU, dari array posisi) atau GPU picking pada > 2.000 node.
- State: `hover`, `selected`, `neighbors` (satu hop). Selected tetap sampai panel ditutup / Escape / klik area kosong.

### FR-8 Memory search
- Search lokal (judul, proyek, kind) atas node yang dimuat; tidak memanggil API baru.
- Enter/klik hasil → fokus kamera + select. Hasil dapat diakses keyboard (combobox ARIA).

### FR-9 Category filtering
- Filter proyek, kind, arsip (sudah ada) + `category` bila tersedia.
- Filter mengubah visibilitas instance (attribute `visible`) dan memudarkan connection terkait dengan transisi 300 ms; tidak membangun ulang scene.

### FR-10 Memory detail preview
- Panel: judul, ID, proyek, kind, status, revisi, `created_at`, `updated_at`, related/supersedes/backlinks (dapat diklik → fokus node), cuplikan konten (`html`, dipotong), tombol “Buka catatan penuh”.
- Desktop: panel kanan 380–420 px; mobile: bottom sheet 40%/85% dengan drag handle.

### FR-11 Camera navigation
- `OrbitControls` dengan damping; batas zoom; reset (tombol + tombol `0`); fokus terbang dengan easing.
- Keyboard: panah geser, Shift+panah putar, `+/-` zoom (konsisten dengan graph 3D sebelumnya).

### FR-12 Mouse interaction
- Hover scale 1 → 1.25 (spring), tetangga bereaksi; pointer proximity mendistorsi liquid dalam radius R (uniform `uPointer`, `uPointerStrength`).
- Drag = orbit; wheel = zoom ke kursor.

### FR-13 Touch interaction
- One-finger swipe = orbit/pan (ikuti preferensi Ocean View saat ini), pinch = zoom, tap = select, long-press (≥450 ms) = “tekan” cairan (ripple kuat).
- Release: spring recovery (stiffness ~120, damping ~14) kembali ke bentuk normal.
- Tap target efektif ≥ 44 px (radius hit diperbesar pada mobile).

### FR-14 Performance management
- `PerformanceManager` memilih tier saat start, memantau frame time, dan menurunkan kualitas (DPR, bloom, jumlah particle, segmen tube) bila rata-rata > budget selama 2 s; tidak menaikkan kembali agresif (hysteresis).
- Pause saat tab tersembunyi, panel dialog modal, atau tombol Jeda.
- Fallback Canvas 2D bila WebGL gagal / `failIfMajorPerformanceCaveat` / shader error.

### FR-15 Live update
- Tombol refresh (sudah ada) dan refresh otomatis setelah create/revise dari dashboard. Diff berdasarkan note ID: node baru “tumbuh”, node hilang menyusut, edge baru menjalankan Connection Growth. Tidak ada rebuild penuh bila jumlah perubahan < 20%.

## 7. Non-Functional Requirements

- **Keamanan:** judul dirender sebagai teks (Canvas/Svelte escape), tidak ada HTML tooltip dari data; CSP tidak dilonggarkan; tidak ada CDN/asset runtime eksternal (HDRI dibundel lokal atau dibuat prosedural).
- **Aksesibilitas:** `prefers-reduced-motion` → animasi idle mati, layout statis; semua aksi tersedia lewat search/daftar; kontras teks panel ≥ 4.5:1; fokus terlihat; Escape menutup panel.
- **Privasi:** jangan tampilkan path server; konten hanya dari endpoint yang sudah memeriksa auth/scope.
- **Ukuran bundle:** chunk Living Memory di-lazy-load; tidak menaikkan threshold warning Vite.
- **Determinisme:** layout dengan seed dari note ID sehingga posisi stabil antar refresh.
- **Resource cleanup:** semua geometry/material/texture/render target di-`dispose()` saat unmount (diuji seperti test Ocean saat ini).

## 8. Visual Design Specification

Tema: **Dark Cosmic Organic Liquid**.

| Token | Nilai | Pemakaian |
|---|---|---|
| `--lm-bg` | `#03040a` → `#070b1a` (radial) | Background |
| `--lm-liquid` | `#05060a`, roughness 0.12, metalness 0.0, clearcoat 1.0 | Permukaan liquid & node |
| `--lm-rim-purple` | `#7c5cff` | Rim light, supersedes |
| `--lm-rim-blue` | `#2f7bff` | Highlight utama |
| `--lm-cyan` | `#3ee6ff` (≤10% layar) | Aliran, aksen selected |
| `--lm-gold` | `#ffc46b` (subtle) | Ringkasan proyek (inti) |
| `--lm-text` | `#dfe8ff` | UI teks |

Karakter visual:
- Node: blob hitam glossy dengan rim light biru/ungu dan inti bercahaya kecil sesuai kind (warna diambil dari palette jenis yang sudah ada, diredam).
- Connection: tube hitam kental dengan highlight specular bergerak (flow) dan ketebalan bervariasi (tebal di dekat node, menipis di tengah, mengembang perlahan).
- Environment: `PMREMGenerator` dari `RoomEnvironment` prosedural (tanpa HDRI eksternal) agar refleksi glossy terlihat.
- Micro particles: 1–3k (desktop) particle debu redup, **tanpa** ID memori, tidak pernah ditampilkan sama dengan node.
- Bloom: hanya pada highlight emisif (threshold tinggi), intensitas rendah; nonaktif di tier rendah.
- Hindari: neon berlebihan, kartu, panel boxy berlebih, garis lurus graph.

UI: overlay minimal transparan (`backdrop-filter` dengan fallback solid), header tipis, kontrol di pojok bawah, panel detail satu-satunya permukaan besar.

## 9. Liquid Animation Specification

| Animasi | Implementasi | Parameter default | Tier rendah |
|---|---|---|---|
| Idle Movement | Vertex shader noise 3D (simplex) pada node & tube | amp 0.04·r, freq 0.6, speed 0.15 | amp ×0.5 |
| Organic Morphing | Noise domain-warp waktu lambat | period 8–14 s | Aktif, tanpa warp |
| Node Breathing | Scale `1 + 0.03·sin(t·0.8 + phase(id))` | phase dari hash ID | Aktif |
| Liquid Flow | UV offset sepanjang tube + bulge berjalan | 0.12 unit/s; supersedes searah | Highlight saja |
| Particle Drift | GPU points, curl noise di vertex shader | 0.02 unit/s | Jumlah ×0.3 |
| Interaction Ripple | Ring buffer 8 ripple (pos, t0, strength) sebagai uniform | decay 1.4 s | 4 ripple |
| Connection Growth | Uniform `uGrow` 0→1 memotong panjang tube | 700 ms easeOutCubic | 300 ms |
| Node Activation | Emissive + scale spring saat select | 1 → 1.25, spring | Sama |

Semua animasi berbasis `clock.getDelta()` dengan clamp dt ≤ 50 ms. Reduced-motion: hanya transisi hover/select ≤150 ms tanpa idle.

## 10. Interaction Specification

### 10.1 Model “cairan kental”
Tiap node punya state pegas di CPU (posisi offset, velocity), diupdate per frame hanya untuk node aktif (hover, selected, tetangga, dalam radius pointer) — maks 64 node aktif.

```
force = attraction(pointer) | repulsion(pointer) + spring(-k·offset) - damping·v
k = 120, damping = 14, maxOffset = 0.35·r
```

- **Attraction**: hover → node dan ujung tube mendekat ke pointer (kekuatan 0.15).
- **Repulsion**: long-press/klik kuat → displacement keluar + ripple.
- **Fluid displacement**: shader menerima `uPointer` (world space di plane kamera) dan menggeser vertex dengan falloff `smoothstep(R,0,d)`.
- **Ripple propagation**: ripple merambat sepanjang tube tetangga dengan delay `dist/speed`.
- **Spring recovery**: saat release, offset kembali dengan overshoot kecil (elastis).
- **Smooth interpolation**: semua parameter visual memakai damp eksponensial `x += (target-x)·(1-exp(-λ·dt))`.

### 10.2 Tabel input

| Input | Aksi |
|---|---|
| Mouse hover node | Scale spring, label, tetangga highlight, distortion lokal |
| Mouse move kosong | Distortion halus liquid sekitar, particle sedikit menjauh |
| Klik node | Select + panel + fokus kamera |
| Klik kosong / Esc | Deselect / tutup panel |
| Drag | Orbit |
| Wheel / pinch | Zoom |
| Tap node | Select + panel |
| Long-press node | Tekan cairan (ripple kuat), tanpa membuka panel |
| Swipe | Orbit/pan |
| Keyboard | Panah, Shift+panah, +/−, 0, `/` fokus search |

## 11. Memory Data Architecture

Sumber kebenaran tetap Markdown immutable di server; frontend hanya mengonsumsi API.

```ts
interface MemoryNode {
  id: string;              // note ID, kunci stabil
  index: number;           // instance index
  project: string; kind: string; title: string;
  status: string; archived: boolean; summary: boolean;
  revision: number; updatedAt: string;
  degree: number;          // dihitung dari edges yang dimuat
  radius: number;          // turunan FR-4
  position: Vec3;          // layout deterministik
}
interface MemoryLink {
  id: string;              // `${type}:${from}->${to}`
  from: number; to: number;
  type: 'related_to' | 'supersedes';
  strength: number;        // 1 related, 1.4 supersedes, +0.3 bila dua arah
}
```

```mermaid
flowchart LR
  MD[(Markdown revisions\n data/notes/id/NNNNNN.md)] --> SRV[Go server\n graph & detail API]
  SRV -->|GraphData JSON| DL[Markdown Data Layer\n fetch + validate]
  DL --> GE[Memory Graph Engine\n nodes, links, degree]
  GE --> LAY[Layout\n deterministic seed]
  LAY --> NM[Node Management\n instance buffers]
  GE --> RE[Relationship Engine\n curves]
  RE --> LRE[Liquid Rendering Engine]
  NM --> LRE
  SRV -->|NoteDetail html| UI[Memory Detail Panel]
```

## 12. Graph Relationship Architecture

- Input hanya `GraphEdge`. Validasi: kedua ujung ada di set node; self-loop dirender sebagai lengkung kecil; duplikat digabung.
- Strength memengaruhi ketebalan dan kecepatan flow, **bukan** keberadaan koneksi.
- Backlink (`referenced_by`, `superseded_by`) ditampilkan di panel dan menjadi edge yang sama dilihat dari arah sebaliknya.
- Relasi lintas proyek: dirender lebih panjang dan redup kecuali node terpilih.
- Fase 5 (opsional): “suggested links” dari kesamaan kata — dirender sebagai kabut putus-putus terpisah, toggle default off, label “saran, belum relasi”.

```mermaid
flowchart TD
  E[GraphEdge dari API] --> V{Kedua ujung dimuat?}
  V -- Tidak --> H[Hitung sebagai relasi tersembunyi]
  V -- Ya --> D{Duplikat related_to dua arah?}
  D -- Ya --> M[Gabung, strength +0.3]
  D -- Tidak --> S[Simpan link]
  M --> C[Bangun curve Catmull-Rom\n dengan offset organik dari hash ID]
  S --> C
  C --> L{Dalam budget tier?}
  L -- Ya --> T[Liquid tube + neck blend]
  L -- Tidak --> G[LOD: garis shader tipis]
```

## 13. Three.js Technical Architecture

### 13.1 Evaluasi teknologi

| Teknologi | Keputusan | Alasan |
|---|---|---|
| Three.js + WebGL2 | **Pakai** | Sudah dependency; WebGL1 → fallback Canvas |
| GLSL custom shader (`onBeforeCompile` pada `MeshPhysicalMaterial`) | **Pakai** | Deformasi, flow, ripple dengan tetap memakai PBR + env map |
| GPU particle system (`Points` + shader) | **Pakai** | Ambient particles murah |
| Instancing (`InstancedMesh`, `InstancedBufferGeometry`) | **Pakai** | Node dan tube dalam sedikit draw call |
| Environment mapping (PMREM, RoomEnvironment) | **Pakai** | Kunci tampilan glossy, tanpa asset eksternal |
| Bloom (`UnrealBloomPass`) | **Pakai, tier tinggi saja** | Highlight emisif; mahal di mobile |
| Metaballs / SDF neck lokal | **Pakai terbatas** | Hanya “neck” di sambungan node–tube melalui geometri, bukan raymarch global |
| Marching Cubes | **Tidak di MVP** | Re-mesh per frame mahal; dipertimbangkan Fase 5 untuk cluster ≤ 50 node aktif |
| Raymarching SDF fullscreen | **Tidak** | Biaya per-pixel × node tidak skalabel di mobile |
| Fluid simulation (Navier–Stokes GPGPU) | **Tidak di MVP** | Fase 5, sebagai efek layar (distortion field 2D) bukan geometri |

### 13.2 Node
- Geometri: `IcosahedronGeometry(1, detail)` detail 3/2/1 per LOD, satu `InstancedMesh` per LOD.
- Attribute instance: `aPhase`, `aKindColor`, `aState` (hover/selected/neighbor/dim), `aScale`.
- Material: `MeshPhysicalMaterial` hitam, clearcoat, env map; shader tambahan noise displacement + rim + emissive core.

### 13.3 Liquid connection
- Kurva: `CatmullRomCurve3` antara dua node dengan 2 titik kontrol offset deterministik (hash ID edge) → organik, tidak lurus.
- Geometri: satu `TubeGeometry` template (segmen 24/12/6, radial 8/6/4) yang di-instance; vertex shader menghitung posisi sepanjang kurva dari attribute instance (p0..p3) sehingga **satu draw call** untuk ribuan tube.
- Profil radius: `r(t) = r0 · (0.55 + 0.45·(1-sin(πt))) · (1 + 0.08·noise(t,time))` → tebal di ujung, ramping di tengah.
- Neck blend: ujung tube melebar 1.6× dan masuk ke dalam radius node 0.3r; shader node menambah displacement ke arah tetangga (maks 4 arah terkuat per node, disimpan di data texture) sehingga permukaan tampak “ditarik” cairan.
- Flow: highlight specular dan bulge bergerak `fract(t - time·speed)`.
- Percabangan dinamis: saat node select, tendril pendek (3–5) tumbuh dari node ke arah tetangga yang tersembunyi/tidak dimuat sebagai indikator, bukan koneksi baru.

### 13.4 Modul

| Modul | File usulan | Tanggung jawab |
|---|---|---|
| Markdown Data Layer | `living/data.ts` | Fetch, validasi `GraphData`, diff untuk live update |
| Memory Graph Engine | `living/graph.ts` | `MemoryNode/Link`, degree, filter state, neighbor query |
| Node Management | `living/nodes.ts` | Instance buffers, map ID↔index, LOD bucket |
| Relationship Engine | `living/links.ts` | Curve control points, strength, budget |
| Liquid Rendering Engine | `living/liquid.ts`, `living/shaders/*.glsl` | Material, tube instancing, neck, flow, ripple uniforms |
| Particle Engine | `living/particles.ts` | Ambient points (tanpa ID) |
| Interaction Engine | `living/interaction.ts` | Raycast/picking, pegas, ripple, pointer field |
| Camera Controller | `living/camera.ts` | OrbitControls, fokus, reset, keyboard |
| UI Layer | `components/LivingMemory.svelte`, `LivingPanel.svelte` | Header, counter, search, filter, panel, kontrol |
| Performance Manager | `living/perf.ts` | Tier, adaptive quality, pause, dispose |

```mermaid
flowchart TB
  UI[UI Layer\n Svelte] <--> IE[Interaction Engine]
  UI --> DL[Markdown Data Layer]
  DL --> GE[Memory Graph Engine]
  GE --> NM[Node Management]
  GE --> RE[Relationship Engine]
  NM --> LR[Liquid Rendering Engine]
  RE --> LR
  PE[Particle Engine] --> R((Three.js Renderer))
  LR --> R
  CC[Camera Controller] --> R
  IE --> CC
  IE --> LR
  PM[Performance Manager] -.quality.-> LR
  PM -.quality.-> PE
  PM -.DPR/pause.-> R
```

### 13.5 Integrasi Memona
- Mode dipilih lewat `OceanMenu` sebagai opsi “Living Memory”; Ocean View tetap tersedia sampai acceptance lulus.
- Lazy import modul Three.js seperti `OceanCanvas.svelte` saat ini.
- Fallback Canvas 2D: node lingkaran gelap dengan rim, koneksi bezier tebal-tipis; tanpa shader.

## 14. Performance Strategy

### 14.1 Strategi
- **Instanced rendering:** target ≤ 12 draw call untuk scene penuh (node LOD×3, tube×2, particles, overlay, post).
- **GPU particle:** posisi ambient dihitung di vertex shader dari seed + waktu; tidak ada update buffer CPU per frame.
- **LOD:** berdasarkan ukuran layar node: > 24 px detail tinggi, 8–24 px sedang, < 8 px sprite/points. Tube: segmen dikurangi sesuai jarak; < budget → garis.
- **Frustum culling:** per cluster proyek (bounding sphere cluster), bukan per instance, karena instancing.
- **Lazy loading:** konten detail hanya saat panel dibuka; chunk 3D di-lazy-load.
- **Dynamic rendering:** render-on-demand saat idle animasi mati (reduced-motion / pause); throttle 30 fps saat tidak ada interaksi > 10 s pada tier rendah.
- **Memory management:** buffer di-prealokasi dengan kapasitas `nextPow2(n)`; reuse saat live update; dispose eksplisit.
- **Animation optimization:** pegas CPU hanya untuk ≤ 64 node aktif; sisanya murni shader.
- **Mobile:** DPR ≤ 1.5 (tier sedang) / 1.0 (rendah), tanpa bloom, particles ≤ 600, tube radial 4.

### 14.2 Tier perangkat (target, harus divalidasi)

| Tier | Deteksi awal | DPR | Bloom | Particles | Tube penuh maks |
|---|---|---|---|---|---|
| High | Desktop GPU diskrit / Apple M-series | ≤2 | Ya | 3.000 | 2.000 |
| Medium | Laptop iGPU, tablet modern | ≤1.5 | Ringan | 1.500 | 800 |
| Low | Smartphone, `deviceMemory ≤ 4`, frame time awal > 22 ms | 1.0 | Tidak | 600 | 300 |

### 14.3 Matriks uji

Target awal (bukan klaim; dicatat hasil aktual di `docs/`):

| Node | Edge (~1,5×) | High | Medium | Low |
|---|---|---|---|---|
| 100 | 150 | ≥ 60 fps | ≥ 60 fps | ≥ 45 fps |
| 500 | 750 | ≥ 60 fps | ≥ 45 fps | ≥ 30 fps |
| 1.000 | 1.500 | ≥ 50 fps | ≥ 30 fps | ≥ 24 fps (LOD agresif) |
| 5.000 | 7.500 | ≥ 30 fps | Mode ringkas | Mode ringkas / fallback |

Catatan: API saat ini membatasi 500 node visual. Uji 1.000 dan 5.000 memakai data sintetis di preview (`frontend/tests/ocean-preview.html` pola serupa) sampai batas server diubah dengan persetujuan.

Metode: Chromium DevTools performance trace, `renderer.info` (draw calls, triangles), stats p50/p95 frame time selama 30 s idle + 30 s interaksi, heap sebelum/sesudah 10× mount/unmount (tidak tumbuh > 5%).

## 15. Responsive Design

| Breakpoint | Layout |
|---|---|
| ≥ 1280 px | Visual penuh, panel kanan 420 px, kontrol bawah kanan |
| 768–1279 px | Panel kanan 360 px atau overlay |
| < 768 px | Bottom sheet, header ringkas, search sebagai ikon yang membuka sheet, kontrol zoom/reset tetap ≥ 44 px |
| Portrait | Layout cluster diputar seperti `orientOcean` |

Mobile mempertahankan karakter liquid: glossy env map + flow highlight tetap ada; yang dikurangi adalah bloom, segmen, particle, dan DPR.

## 16. User Flow

```mermaid
sequenceDiagram
  actor U as Pengguna
  participant UI as UI Layer
  participant IE as Interaction Engine
  participant LR as Liquid Renderer
  participant API as Memona API
  U->>UI: Buka Memori (Living Memory)
  UI->>API: GET graph
  API-->>UI: GraphData
  UI->>LR: Bangun scene + growth animation
  U->>IE: Hover / tap node
  IE->>LR: hover state, ripple, distortion
  U->>IE: Klik node
  IE->>UI: select(noteID)
  UI->>API: GET detail(noteID)
  API-->>UI: NoteDetail (html tersanitasi)
  UI->>LR: fokus kamera + highlight tetangga
  U->>UI: Klik relasi di panel
  UI->>LR: fokus node relasi
  U->>UI: Tutup panel / Esc
  UI->>LR: deselect + spring recovery
```

## 17. Technical Constraints

- Stack tetap: Svelte + TypeScript + Vite, Three.js `0.186.x`; dependency baru (mis. `postprocessing`) butuh persetujuan. Gunakan `three/addons` lebih dulu.
- Build: `make build` membangun UI lalu embed ke binary Go; dist yang di-commit harus hasil build terbaru.
- CSP & sanitasi: tidak ada `innerHTML` dari judul; konten hanya `html` server.
- Batas server 500 node dan flag `truncated` wajib dihormati.
- Mode workspace: hanya catatan aktif workspace, tanpa pemilih proyek/arsip.
- WebGL2 diwajibkan untuk mode penuh; selain itu fallback.
- Tidak ada perubahan format penyimpanan atau API tanpa keputusan terpisah.

## 18. Acceptance Criteria

### Otomatis (node test / Go test)
- **AC-1** Untuk N node API, scene memiliki tepat N instance terlihat (sebelum filter) dan `Map` ID→index bijektif.
- **AC-2** Jumlah liquid link = jumlah edge valid setelah dedup; edge dengan ujung tak dimuat tidak dirender dan dilaporkan.
- **AC-3** Tidak ada link yang dibuat tanpa `GraphEdge` sumber (test menyuntik graph tanpa edge → 0 tube).
- **AC-4** Layout deterministik: urutan input berbeda menghasilkan posisi sama per ID.
- **AC-5** Particle ambient tidak memiliki ID dan tidak bisa di-pick.
- **AC-6** Dispose melepas semua geometry/material/texture/render target (counter `renderer.info.memory` kembali ke baseline).
- **AC-7** Live update: menambah 1 note dan 1 edge tidak mengubah index node lain.

### Manual browser (Chromium desktop + Android fisik)
- **AC-8** Liquid connection tampak menyatu dengan node (neck terlihat) pada zoom default dan dekat.
- **AC-9** Dengan tanpa input selama 10 s, liquid flow, breathing, dan particle drift bergerak; dengan reduced-motion, tidak ada gerak idle.
- **AC-10** Hover (mouse) dan touch/long-press menghasilkan respons visual dan kembali elastis ≤ 1,5 s.
- **AC-11** Klik/tap node membuka detail catatan dengan ID yang sama; link relasi di panel memfokuskan node yang benar.
- **AC-12** Search memilih node dan kamera memfokus; filter proyek/kind/arsip menyembunyikan node dan link terkait tanpa membuka memori lain.
- **AC-13** Judul `<img onerror=...>` tampil sebagai teks.
- **AC-14** WebGL dimatikan → fallback Canvas/pemilih memori muncul dan detail tetap dapat dibuka.
- **AC-15** Target FPS Bagian 14.3 untuk 100 dan 500 node terpenuhi atau gap tercatat di dokumen hasil uji.
- **AC-16** Visual tidak menampilkan wajah, mata, mulut, atau karakter.

## 19. Development Roadmap

| Fase | Isi | Keluaran | Exit criteria |
|---|---|---|---|
| 1 Foundation | Data layer, graph engine, layout, node instancing, link garis dasar, panel minimal, opsi menu | Mode Living Memory dapat dipilih | AC-1..5, AC-11 |
| 2 Liquid Engine | Tube instancing + kurva, material glossy + env map, flow, breathing, neck blend | Tampilan liquid | AC-8, AC-9 |
| 3 Interaction | Pegas, pointer distortion, ripple, touch/long-press, fokus kamera, panel lengkap & bottom sheet | Interaksi penuh | AC-10..14 |
| 4 Optimization | Tier, LOD, culling per cluster, adaptive quality, uji 1k/5k sintetis, dispose audit | Laporan performa di `docs/` | AC-6, AC-7, AC-15 |
| 5 Enhancement | Distortion field fluid 2D, marching cubes lokal cluster, suggested links (opsional), bloom lanjutan | Eksperimen di balik flag | Tidak menurunkan tier |

## 20. MVP Scope

MVP = Fase 1–3 + subset Fase 4 (tier detection, DPR, pause, dispose).

Termasuk: node per catatan, liquid connection dari edge aktual, glossy material, animasi idle, hover/tap/long-press, search, filter yang ada, panel detail, fallback, reduced-motion, mobile bottom sheet.

Tidak termasuk: favorites, tags, keyword-based links, fluid simulation, marching cubes, perubahan batas 500 node, pengeditan Markdown dari scene.

## 21. Future Enhancements

- Favorites/pin (butuh penyimpanan per user dan persetujuan desain data).
- Tags di frontmatter + filter.
- Suggested relationships berbasis keyword/semantic (lihat `docs/semantic-search-evaluation.md`), selalu dibedakan dari relasi nyata.
- Timeline scrubber berdasarkan `updated_at`/revisi (cairan “tumbuh” seiring waktu).
- Server-side pagination graph untuk > 500 node dengan cluster agregat.
- Audio-reactive / haptic feedback di mobile (opsional).

## Lampiran A — Pertanyaan terbuka (perlu keputusan sebelum implementasi)

1. Living Memory **menggantikan** Ocean View atau menjadi mode tambahan? (Usulan: mode tambahan sampai acceptance lulus.)
2. Apakah perubahan reef yang belum di-commit di working tree saat ini dibatalkan, di-commit, atau disimpan terpisah?
3. Apakah batas 500 node server boleh dinaikkan atau tetap?
4. Perlukah field `created_at`/`category` ditambahkan ke respons graph (perubahan API Go)?
5. Favorites dan tags masuk roadmap produk atau tidak?
6. Perangkat acuan Low tier (model Android spesifik) untuk acceptance.
