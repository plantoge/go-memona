<script lang="ts">
  import NoteBody from '../src/lib/components/NoteBody.svelte';
  import MarkdownEditor from '../src/lib/components/MarkdownEditor.svelte';
  import ThemeControls from '../src/lib/components/ThemeControls.svelte';
  let editing = $state(false);
  let content = $state('---\nname: contoh-ui\ndescription: Dokumen sintetis untuk menguji metadata, tabel, dan blok kode.\nmetadata:\n  version: "1.0"\n---\n\n# Panduan antarmuka\n\nIsi asli tetap tersimpan utuh. Metadata ditampilkan terpisah, bukan sebagai judul besar.\n\n## Token warna\n\n| Token | Nilai |\n| --- | --- |\n| background | `#100D19` |\n\n```css\n.panel { background: var(--surface); border-radius: 20px; }\n```\n');
  const html = '<details class="document-frontmatter"><summary>Metadata dokumen <span>YAML</span></summary><pre><code>name: contoh-ui\ndescription: Dokumen sintetis untuk menguji metadata, tabel, dan blok kode.\nmetadata:\n  version: "1.0"\n</code></pre></details><h1>Panduan antarmuka</h1><p>Isi asli tetap tersimpan utuh. Metadata ditampilkan terpisah, bukan sebagai judul besar.</p><h2>Token warna</h2><table><thead><tr><th>Token</th><th>Nilai</th></tr></thead><tbody><tr><td>background</td><td><code>#100D19</code></td></tr><tr><td>surface</td><td><code>#1C172B</code></td></tr></tbody></table><h2>Contoh kode</h2><pre><code class="language-css">.panel {\n  background: var(--surface);\n  border-radius: 20px;\n  /* Baris panjang tetap utuh, gulir horizontal hanya di dalam blok kode. */\n}</code></pre>';
</script>
<main class="preview-shell">
  <header><div><p class="hint">Data sintetis · pratinjau pembaca</p><h1>contoh-ui</h1></div><ThemeControls fallback="system" /></header>
  <button type="button" class="secondary" onclick={() => editing = !editing}>{editing ? 'Tutup editor' : 'Edit isi memori'}</button>
  <section class="note-reader">
    {#if editing}<label for="fixture-content">Isi Markdown</label><MarkdownEditor id="fixture-content" bind:value={content} />{:else}<NoteBody {content} {html} downloadURL="data:text/plain,fixture" />{/if}
  </section>
</main>
<style>
  .preview-shell { max-width: 1060px; margin: auto; padding: 28px; }
  header { display: flex; justify-content: space-between; align-items: center; gap: 16px; }
  .note-reader { padding: 28px 0; }
  @media (max-width: 600px) { .preview-shell { padding: 16px; } }
</style>
