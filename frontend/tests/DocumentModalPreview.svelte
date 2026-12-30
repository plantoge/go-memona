<script lang="ts">
  import NoteDetail from '../src/lib/components/NoteDetail.svelte';
  import ThemeControls from '../src/lib/components/ThemeControls.svelte';
  import type { Note, NoteDetail as Detail } from '../src/lib/types';
  const content = '---\nname: contoh-dokumen\n---\n\n# Panduan sintetis\n\nTulis dan sunting dokumen di kanvas ini.\n\n| Nama | Status | Jumlah |\n| :--- | :---: | ---: |\n| Catatan A | Draf | 10 |\n| Catatan B | Siap | 20 |\n\n' + 'Paragraf panjang sintetis untuk memastikan seluruh isi dimuat, bukan hanya pratinjau.\n\n'.repeat(1400) + '\nAKHIR DOKUMEN SINTETIS';
  const base: Note = { id: 'synthetic-document', project: 'demo', kind: 'knowledge', title: 'Panduan kerja', content: content.slice(0, 1000), status: 'unverified', source: 'Fixture sintetis', author: 'demo', revision: 1, archived: false, created_at: '2026-12-03T00:00:00Z', updated_at: '2026-12-03T00:00:00Z' };
  let detail = $state<Detail>({ note: base, html: '<h1>Panduan sintetis</h1><p>Data sintetis: gunakan Modifikasi untuk memuat seluruh dokumen.</p>', history: [], content_truncated: true, content_next_offset: 1000, content_bytes: new TextEncoder().encode(content).length });
  let saving = $state(false), savedBytes = $state(0), failSave = $state(false), failLoad = $state(false);
  let requestedPages = $state(0);
  const embedded = !new URLSearchParams(location.search).has('dialog');
  window.fetch = async (path) => {
    if (failLoad) return new Response('{}', { status: 503 });
    const url = new URL(String(path), location.origin), offset = Number(url.searchParams.get('offset'));
    if (!url.pathname.includes('/content-page')) throw new Error('Only synthetic content pages allowed');
    requestedPages++;
    const all = new TextEncoder().encode(content), bytes = all.slice(offset, offset + 32768), text = new TextDecoder().decode(bytes);
    return new Response(JSON.stringify({ note: { ...base, content: text }, offset, next_offset: offset + bytes.length, total_bytes: all.length, truncated: offset + bytes.length < all.length }), { headers: { 'Content-Type': 'application/json' } });
  };
</script>
<main>
  <header><p>Fixture sintetis · tidak mengakses data server</p><ThemeControls /></header>
  <div class="actions"><label><input type="checkbox" bind:checked={failSave}> Gagalkan simpan</label><label><input type="checkbox" bind:checked={failLoad}> Gagalkan muat</label></div>
  <p role="status" id="fixture-result">Halaman: {requestedPages} · Tersimpan: {savedBytes} byte</p>
  <NoteDetail {embedded} {detail} loading={false} {saving} error="" onclose={() => {}} onchange={() => {}} onopen={() => {}} onsaveconnections={async () => true} onsavecontent={async input => {
    saving = true;
    try {
      if (failSave) return false;
      savedBytes = new TextEncoder().encode(input.content).length;
      detail = { ...detail, note: { ...detail.note, ...input, revision: detail.note.revision + 1 }, content_truncated: false, html: '<p>Revisi sintetis baru tersimpan.</p>' };
      return true;
    } finally { saving = false; }
  }} />
</main>
<style>main { max-width: 1100px; margin: auto; padding: 24px; } header { display: flex; align-items: center; justify-content: space-between; gap: 12px; } .actions { flex-wrap: wrap; } @media (max-width: 600px) { main { padding: 16px; } }</style>
