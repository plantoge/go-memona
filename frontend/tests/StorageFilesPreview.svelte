<script lang="ts">
  import StorageFiles from '../src/lib/components/StorageFiles.svelte';
  import type { StorageFiles as Report } from '../src/lib/types';
  let state = $state('files'), page = $state(0);
  let report = $derived<Report>({root_directory:'/home/apps/memona/data',notes_directory:'/home/apps/memona/data/notes',files:state === 'empty' ? [] : [{path:`${'a'.repeat(32)}/${page ? '000002' : '000001'}.md`,bytes:2048,modified_at:'2026-12-02T07:00:00Z'}],next_cursor:page ? '' : 'synthetic',complete:state !== 'partial',issues:state === 'partial' ? {entry_limit:1} : {}});
</script>
<main style="padding:24px;max-width:1000px;margin:auto"><h1>Penyimpanan — fixture sintetis</h1>
  <label>Keadaan<select bind:value={state}><option value="files">Berisi</option><option value="empty">Kosong</option><option value="loading">Memuat</option><option value="error">Gagal</option><option value="partial">Tidak lengkap</option></select></label>
  <StorageFiles report={state === 'loading' || state === 'error' ? null : report} loading={state === 'loading'} error={state === 'error' ? 'Simulasi gagal memuat.' : ''} hasPrevious={page > 0} onrefresh={() => {page = 0; state = 'files';}} onpage={next => page = next ? 1 : 0} />
</main>
