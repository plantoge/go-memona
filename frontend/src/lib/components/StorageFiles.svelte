<script lang="ts">
  import { date, type StorageFiles } from '../types';
  import { bytes, issueLabel } from '../storage-health';
  let { report, loading, error, onrefresh, onpage, hasPrevious }: {
    report: StorageFiles | null; loading: boolean; error: string;
    onrefresh: () => void; onpage: (next: boolean) => void; hasPrevious: boolean;
  } = $props();
</script>
<section class="stack storage-files" aria-labelledby="storage-files-heading" aria-busy={loading}>
  <div class="section-heading"><h2 id="storage-files-heading">File catatan memori</h2><button type="button" class="secondary" disabled={loading} onclick={onrefresh}>Muat ulang daftar</button></div>
  <p class="muted">Lokasi di server Memona, bukan di perangkat browser. Daftar baca-saja mencakup file Markdown seluruh proyek, histori, dan arsip. Akun dan API key tidak ditampilkan.</p>
  {#if loading}<p role="status">Memuat daftar file…</p>
  {:else if error}<p role="alert" class="inline-error">{error}</p>
  {:else if report}
    <dl class="paths"><dt>Root data</dt><dd><code>{report.root_directory}</code></dd><dt>Direktori semua catatan</dt><dd><code>{report.notes_directory}</code></dd></dl>
    <p class="hint">Pola file: <code>notes/&lt;ID catatan&gt;/&lt;nomor revisi&gt;.md</code>. Setiap revisi disimpan sebagai file terpisah. Jangan mengubah atau menghapus histori langsung dari disk.</p>
    {#if !report.complete}<p class="inline-error">Pemindaian halaman tidak lengkap atau ditemukan file yang tidak aman; daftar ini bukan inventaris lengkap.</p>{/if}
    {#if Object.keys(report.issues).length}<ul>{#each Object.entries(report.issues) as [code, count]}<li>{issueLabel(code)}: {count}</li>{/each}</ul>{/if}
    {#if report.files.length}
      <ul class="file-list">{#each report.files as file (file.path)}<li><code>{file.path}</code><span>{bytes(file.bytes)} · {date(file.modified_at)}</span></li>{/each}</ul>
    {:else}<p class="empty-state">{report.complete && !hasPrevious ? 'Belum ada file catatan memori.' : 'Tidak ada file yang dapat ditampilkan pada halaman ini.'}</p>{/if}
    <nav class="actions" aria-label="Halaman file catatan"><button type="button" class="secondary" disabled={loading || !hasPrevious} onclick={() => onpage(false)}>Sebelumnya</button><button type="button" class="secondary" disabled={loading || !report.next_cursor} onclick={() => onpage(true)}>Berikutnya</button></nav>
    <p class="hint">Maksimal 100 file per halaman; pemindaian metadata dibatasi 20.000 entri / 5 detik. Ukuran adalah ukuran file di disk termasuk metadata, bukan hanya isi catatan. Daftar dapat berubah jika ada penulisan; muat ulang untuk kembali ke awal.</p>
  {:else}<p class="empty-state">Daftar belum tersedia. Gunakan Muat ulang daftar untuk mencoba kembali.</p>{/if}
</section>
<style>
  .storage-files { margin-top: 24px; min-width: 0; }
  .section-heading { flex-wrap: wrap; }
  .paths { margin: 0; }
  dt { color: var(--muted); }
  dd { margin: 4px 0 16px; }
  code { overflow-wrap: anywhere; white-space: normal; }
  .file-list { list-style: none; padding: 0; margin: 0; }
  .file-list li { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px 16px; padding-block: 12px; border-bottom: 1px solid var(--line); }
  .file-list span { color: var(--muted); font-size: .875rem; }
</style>
