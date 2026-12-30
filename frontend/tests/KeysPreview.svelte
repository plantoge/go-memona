<script lang="ts">
  import Keys from '../src/lib/components/Keys.svelte';
  import UserApp from '../src/UserApp.svelte';
  import type { APIKey } from '../src/lib/types';

  const workspace = new URLSearchParams(location.search).has('workspace');
  let keys = $state<APIKey[]>([
    { id: 'demo-openbot', name: 'Openbot sintetis', prefix: 'mm_demo', projects: ['demo'], permissions: ['read'], revoked: false, created_at: '2026-12-01T00:00:00Z' },
    { id: 'demo-expired', name: 'Kunci kedaluwarsa sintetis', prefix: 'mm_demo', projects: ['demo'], permissions: ['read'], revoked: false, created_at: '2026-12-01T00:00:00Z', expires_at: '2000-01-01T00:00:00Z' },
    { id: 'demo-long', name: 'Nama key panjang sintetis ' + 'tanpa-spasi-'.repeat(8), prefix: 'mm_demo', projects: ['demo'], permissions: ['read'], revoked: false, created_at: '2026-12-01T00:00:00Z' },
    { id: 'demo-revoked', name: 'JANGAN TAMPILKAN KEY DICABUT', prefix: 'mm_demo', projects: ['demo'], permissions: ['read'], revoked: true, created_at: '2026-12-01T00:00:00Z' },
  ]);
  let failed = $state(false), loading = $state(false);
  // Deny all real requests; every response is synthetic and local to this fixture.
  window.fetch = async (input, init) => {
    const path = new URL(String(input), location.origin).pathname;
    let body: unknown;
    if (path === '/api/user/session') body = { user: { id: 'demo-user', email: 'demo@example.invalid', name: 'Pengguna sintetis' }, csrf: 'synthetic-csrf' };
    else if (path === '/api/user/workspaces') body = [{ id: 'demo-workspace', project: 'demo', name: 'Ruang sintetis', kind: 'personal', role: 'owner' }];
    else if (path === '/api/user/categories') body = [];
    else if (path === '/api/user/notes') body = [];
    else if (path === '/api/user/keys') body = keys.map(key => ({ ...key, workspace_id: 'demo-workspace' }));
    else if (path.startsWith('/api/user/keys/') && path.endsWith('/revoke') && init?.method === 'POST') {
      if (failed) return new Response(JSON.stringify({ error: 'Pencabutan sintetis gagal.' }), { status: 503 });
      const id = path.split('/')[4];
      keys = keys.map(key => key.id === id ? { ...key, revoked: true } : key);
      body = {};
    } else throw new Error('Fixture menolak request non-sintetis');
    return new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json' } });
  };
</script>

<aside class="fixture-controls">
  <p>Fixture sintetis — tidak mengakses key atau data server.</p>
  <a href={workspace ? '?' : '?workspace'}>{workspace ? 'Pratinjau admin' : 'Pratinjau workspace'}</a>
  <label><input type="checkbox" bind:checked={failed}> Gagalkan pencabutan</label>
  {#if !workspace}<label><input type="checkbox" bind:checked={loading}> Memuat</label>{/if}
</aside>
{#if workspace}<UserApp />{:else}
  <main>
    <Keys {keys} {loading} saving={false} token="" endpoint="https://memona.example.invalid/mcp" oncreate={async () => false} ondismiss={() => {}} onstatus={() => {}} onrevoke={async selected => {
      if (failed) throw new Error('Pencabutan sintetis gagal.');
      keys = keys.map(key => key.id === selected.id ? { ...key, revoked: true } : key);
    }} />
  </main>
{/if}

<style>
  main { max-width: 1000px; margin: auto; padding: 16px; }
  .fixture-controls { position: relative; z-index: 10; padding: 12px; background: var(--surface); display: flex; flex-wrap: wrap; gap: 12px; align-items: center; }
  .fixture-controls p { margin: 0; }
  .fixture-controls label { display: inline-flex; gap: 8px; align-items: center; margin: 0; }
</style>
