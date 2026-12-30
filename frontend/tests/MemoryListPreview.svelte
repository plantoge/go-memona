<script lang="ts">
  import Notes from '../src/lib/components/Notes.svelte';
  import type { Note, Category } from '../src/lib/types';
  let categories = $state<Category[]>([
    { id: 'hub', name: 'hub' },
    { id: 'work', name: 'Pekerjaan' },
    { id: 'docs', name: 'Dokumentasi pribadi', parent_id: 'work' },
    { id: 'guide', name: 'Panduan', parent_id: 'docs' },
    { id: 'setup', name: 'Instalasi', parent_id: 'guide' },
    { id: 'meeting', name: 'Rapat', parent_id: 'work' },
    { id: 'personal', name: 'Pribadi' },
    { id: 'ideas', name: 'Ide', parent_id: 'personal' },
  ]);
  let failCategory = $state(false), busy = $state(false);
  async function changeCategory(action: string, id: string, name: string, parentID?: string) {
    if (failCategory) return false;
    if (action === 'create') categories = [...categories, {id,name,parent_id:parentID}];
    if (action === 'rename') categories = categories.map(c => c.id === id ? {...c,name} : c);
    if (action === 'move') categories = categories.map(c => c.id === id ? {...c,parent_id:parentID} : c);
    if (action === 'delete') categories = categories.filter(c => c.id !== id);
    return true;
  }
  let moved = $state('');
  let opened = $state('');
  const notes = [1, 2, 3].map(i => ({ id: `fixture-${i}`, title: i === 2 ? 'Catatan dengan judul panjang untuk memeriksa pemotongan teks di layar kecil' : `Catatan contoh ${i}`, project: 'demo', kind: 'hub', content: 'Isi fixture sintetis untuk memeriksa bar pilihan dan kesejajaran daftar.', revision: 1, status: 'unverified', updated_at: '2026-12-02T04:00:00Z' } as Note));
</script>
<svelte:head><title>Fixture daftar memori — data sintetis</title></svelte:head>
<main data-ui="soft-neon" style="padding: 16px; max-width: 1200px; margin: auto;">
  <p>Preview UI — data sintetis</p>
  <label class="pilihan"><input id="fail-category" class="cek" type="checkbox" bind:checked={failCategory}>Simulasikan gagal menyimpan jenis</label>
  <label class="pilihan"><input id="busy-category" class="cek" type="checkbox" bind:checked={busy}>Simulasikan sedang menyimpan</label>
  <Notes {notes} {categories} oncategorychange={changeCategory} projects={['demo']} loading={false} projectLoading={false} skills={false} reading={false} selected="" {busy} preview={false} onsearch={() => {}} onopen={id => opened = id} onpreview={() => {}} onmove={async (targets, category) => { moved = `${targets.length} → ${category}`; }}>
    {#snippet reader()}<aside class="note-reader"><h2>Pratinjau memori</h2><p>{opened || 'Pilih judul catatan untuk membacanya.'}</p></aside>{/snippet}
  </Notes>
  <p id="move-result" role="status">{moved}</p>
</main>
