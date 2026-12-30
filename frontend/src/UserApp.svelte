<script lang="ts">
  import {fullContentForm,loadFullContent} from './lib/full-content';
  import { onMount, tick } from 'svelte';
  import Icon from './lib/components/Icon.svelte';
  import WorkspaceCategories from './lib/components/WorkspaceCategories.svelte';
  import MemoryRoots from './lib/components/MemoryRoots.svelte';
  import ThreeSpace from './lib/components/ThreeSpace.svelte';
  let roots = $state(true);
  async function editRoot(n:Note){
    if(selected?.id!==n.id)await openNote(n);
    if(selected?.id===n.id)await startNote(selected);
  }
  import MemorySelection from './lib/components/MemorySelection.svelte';
  import MemoryModal from './lib/components/MemoryModal.svelte';
  import NoteEditor from './lib/components/NoteEditor.svelte';
  import type { NoteInput as EditorInput } from './lib/note-editor';
  import type { Category, CategoryAction } from './lib/types';
  import { categoryTree } from './lib/category-tree';
  let categories = $state<Category[]>([]), categoryFilter = $state('');
  const typesTree = $derived(categoryTree(categories));
  let picked = $state<string[]>([]);
  import KnowledgeGraph from './lib/components/KnowledgeGraph.svelte';
  import { EMPTY_GRAPH, graphData } from './lib/graph';
  import ThemeControls from './lib/components/ThemeControls.svelte';
  import PwaControls from './lib/components/PwaControls.svelte';
  import DatePicker from './lib/components/DatePicker.svelte';
  import { observeScrollChrome } from './lib/scroll-chrome';
  import { slidingPill } from './lib/sliding-pill';
  import { createAPI, array, errorMessage, isStale } from './lib/api';
  import { date, kindLabels, statusLabel, type Note, type GraphData } from './lib/types';
  import { keyIsActive, keyStatus, visibleKeys } from './lib/key-list';
  import { splitWorkspaces, notePath, expiryValue, type Workspace, type Invitation, type UserKey } from './user-contract';
  type View = 'notes' | 'graph' | 'keys' | 'teams';
  const views = [{ id: 'notes', label: 'Memori', short: 'Memori', icon: 'notes' }, { id: 'graph', label: 'Ocean View', short: 'Ocean', icon: 'graph' }, { id: 'keys', label: 'Kunci MCP', short: 'Kunci MCP', icon: 'key' }, { id: 'teams', label: 'Tim & undangan', short: 'Tim', icon: 'projects' }] as const;
  type NoteInput = { workspace_id: string; kind: string; title: string; content: string; status: string; source: string };
  const blankNote = (): NoteInput => ({ workspace_id: '', kind: 'hub', title: '', content: '', status: 'unverified', source: '' });

  let session = $state<'checking' | 'out' | 'in'>('checking');
  let user = $state<{ id: string; email: string; name: string } | null>(null);
  let personal = $state<Workspace | null>(null);
  let teams = $state<Workspace[]>([]);
  let workspaceID = $state('');
  let view = $state<View>('graph');
  let notes = $state<Note[]>([]);
  let graph = $state<GraphData>(EMPTY_GRAPH);
  let graphQuery = $state('');
  let keys = $state<UserKey[]>([]);
  const listedKeys = $derived(visibleKeys(keys));
  let invitations = $state<Invitation[]>([]);
  let selected = $state<Note | null>(null);
  let selectedTruncated=$state(false);
  let editor = $state<NoteInput>(blankNote());
  let editing = $state(false);
  let creating = $state(false);
  let teamName = $state('');
  let inviteEmail = $state('');
  let keyName = $state('');
  let keyPermissions = $state<string[]>(['read']);
  let keyExpiry = $state('');
  let token = $state('');
  let busy = $state(false);
  let loading = $state(false);
  let error = $state('');
  let message = $state('');
  let loadID = 0;
  let main = $state<HTMLElement>();
  const viewTitle = $derived(views.find(item => item.id === view)?.label);
  const api = createAPI(() => { clearSession(); message = 'Sesi berakhir. Silakan masuk kembali.'; });
  const workspaces = $derived(personal ? [personal, ...teams] : teams);
  const current = $derived(workspaces.find(w => w.id === workspaceID));
  const canInvite = $derived(teams.some(t => t.id === workspaceID && (t.role === 'owner' || t.role === 'admin')));

  function clearSession() {
    loadID++;
    api.reset(); session = 'out'; user = null; personal = null; teams = []; workspaceID = '';
    notes = []; graph = EMPTY_GRAPH; graphQuery = ''; keys = []; invitations = []; selected = null; editing = false; creating = false; editor = blankNote(); token = '';
  }
  function fail(e: unknown) { if (!isStale(e)) { error = errorMessage(e); message = ''; } }
  async function initialize() {
    try {
      const result = await api.request<{ user: { id: string; email: string; name: string }; csrf: string }>('/api/user/session');
      if (!result?.user?.id || !result.csrf) throw new Error('Sesi tidak valid. Muat ulang halaman.');
      api.setSession(result.csrf); user = result.user; session = 'in';
      await loadWorkspaces();
    } catch (e) {
      if (!isStale(e)) { clearSession(); if (e instanceof Error && !('status' in e && e.status === 401)) fail(e); }
    }
  }
  onMount(() => {
    const stopScroll = observeScrollChrome();
    void initialize();
    return () => { stopScroll(); api.reset(); };
  });

  async function loadWorkspaces(preferred = workspaceID) {
    const result = array(await api.request<Workspace[] | null>('/api/user/workspaces'));
    const split = splitWorkspaces(result);
    personal = split.personal; teams = split.teams;
    const ids = [split.personal.id, ...split.teams.map(t => t.id)];
    const next = ids.includes(preferred) ? preferred : split.personal.id;
    if (next !== workspaceID) graphQuery = '';
    workspaceID = next;
    await loadView();
  }
  async function loadView() {
    const id = ++loadID;
    const requestedWorkspace = workspaceID;
    loading = true; error = ''; selected = null; editing = false;
    notes = []; graph = EMPTY_GRAPH; keys = []; invitations = [];
    try {
      const cs = array(await api.request<Category[]>(`/api/user/categories?${new URLSearchParams({workspace_id: requestedWorkspace})}`));
      if (id !== loadID || requestedWorkspace !== workspaceID) return;
      categories = cs; picked = []; categoryFilter = '';
      if (view === 'graph') {
        const result = await api.request<GraphData>(`/api/user/graph?${new URLSearchParams({ workspace_id: requestedWorkspace, q: graphQuery })}`);
        if (id === loadID && requestedWorkspace === workspaceID) graph = graphData(result);
      } else if (view === 'notes') {
        const result = array(await api.request<Note[] | null>(`/api/user/notes?${new URLSearchParams({ workspace_id: requestedWorkspace })}`));
        if (id === loadID && requestedWorkspace === workspaceID) notes = result;
      } else if (view === 'keys') {
        const result = array(await api.request<UserKey[] | null>('/api/user/keys'));
        if (id === loadID) keys = result;
      } else {
        const result = array(await api.request<Invitation[] | null>('/api/user/invitations'));
        if (id === loadID) invitations = result;
      }
    } catch (e) { if (id === loadID) fail(e); }
    finally { if (id === loadID) loading = false; }
  }
  function changeWorkspace(event: Event) {
    const next = (event.currentTarget as HTMLSelectElement).value;
    if (token && !confirm('Token baru akan disembunyikan. Sudah menyimpannya dengan aman?')) {
      (event.currentTarget as HTMLSelectElement).value = workspaceID; return;
    }
    if (token) dismissToken();
    workspaceID = next;
    graphQuery = ''; message = ''; void loadView();
  }
  async function changeCategory(actionName: CategoryAction, id: string, name: string, parentID?: string) {
    const requestedWorkspace = workspaceID;
    let ok = false;
    await action(async () => {
      const updated = await api.request<Category[]>(`/api/user/categories?${new URLSearchParams({workspace_id: requestedWorkspace})}`, 'POST', {action: actionName, id, name, parent_id: parentID});
      if (requestedWorkspace !== workspaceID) return;
      categories = updated;
      if (actionName === 'delete' && categoryFilter === id) categoryFilter = '';
      ok = true;
      message = 'Jenis diperbarui.';
    });
    return ok;
  }
  async function moveSelected(targets: Note[], destination: string) {
    await action(async () => {
      let moved = 0;
      try {
        for (const n of targets) {
          await api.request(`/api/user/notes/${n.id}/category?${new URLSearchParams({workspace_id: workspaceID})}`, 'POST', {category: destination, expected_revision: n.revision}); moved++;
        }
        await loadView(); message = `${moved} catatan dipindahkan.`;
      } catch (e) { await loadView(); throw new Error(`${moved} catatan dipindahkan. ${errorMessage(e)}`); }
    });
  }
  function switchView(next: View) {
    if (token && next !== 'keys' && !confirm('Token baru akan disembunyikan. Sudah menyimpannya dengan aman?')) return;
    if (token && next !== 'keys') dismissToken();
    if (next === view) return;
    graphQuery = '';
    view = next; message = '';
    void tick().then(() => { main?.focus(); main?.scrollIntoView({ block: 'start' }); });
    void loadView();
  }
  async function action(task: () => Promise<void>) {
    if (busy) return;
    busy = true; error = ''; message = '';
    try { await task(); } catch (e) { fail(e); }
    finally { busy = false; }
  }
  function dismissToken() { token = ''; }
  async function logout() {
    if (token && !confirm('Token yang baru dibuat belum disalin? Token tidak dapat ditampilkan lagi.')) return;
    await action(async () => { await api.request('/api/user/logout', 'POST', {}); clearSession(); });
  }
  async function createTeam(event: SubmitEvent) {
    event.preventDefault();
    await action(async () => {
      const created = await api.request<Workspace>('/api/user/teams', 'POST', { name: teamName.trim() });
      teamName = ''; await loadWorkspaces(created?.id); message = 'Tim dibuat.';
    });
  }
  async function invite(event: SubmitEvent) {
    event.preventDefault();
    await action(async () => {
      await api.request(`/api/user/teams/${encodeURIComponent(workspaceID)}/invite`, 'POST', { email: inviteEmail.trim() });
      inviteEmail = ''; message = 'Undangan tersedia di aplikasi untuk akun Google dengan email tersebut. Belum ada email otomatis.';
    });
  }
  async function accept(id: string) {
    await action(async () => {
      await api.request(`/api/user/invitations/${encodeURIComponent(id)}/accept`, 'POST', {});
      await loadWorkspaces(); message = 'Undangan diterima.';
    });
  }
  function togglePermission(permission: string) {
    keyPermissions = keyPermissions.includes(permission) ? keyPermissions.filter(p => p !== permission) : [...keyPermissions, permission];
  }
  async function createKey(event: SubmitEvent) {
    event.preventDefault();
    if (!keyPermissions.length) { error = 'Pilih setidaknya satu izin.'; return; }
    if (token && !confirm('Token sebelumnya akan disembunyikan. Sudah menyimpannya dengan aman?')) return;
    await action(async () => {
      const result = await api.request<{ token: string; key: UserKey }>('/api/user/keys', 'POST', {
        workspace_id: workspaceID, name: keyName.trim(), permissions: keyPermissions,
        expires_at: expiryValue(keyExpiry),
      });
      if (!result?.token) throw new Error('Token tidak tersedia. Periksa daftar kunci sebelum membuat lagi.');
      token = result.token; keyName = ''; keyExpiry = '';
      await loadView(); message = 'Kunci dibuat. Token hanya ditampilkan sekali.';
    });
  }
  async function revoke(key: UserKey) {
    if (!confirm(`Cabut kunci “${key.name}”? Akses MCP-nya akan berhenti.`)) return;
    await action(async () => {
      await api.request(`/api/user/keys/${encodeURIComponent(key.id)}/revoke`, 'POST', {});
      await loadView(); message = 'Kunci dicabut.';
    });
  }
  async function searchGraph(query: string) {
    graphQuery = query;
    await loadView();
  }
  async function openGraphNote(id: string) {
    const node = graph.nodes.find(n => n.id === id);
    if (!node) return;
    await openNote(node);
  }
  async function openNote(note: Pick<Note, 'id'>) {
    const id = ++loadID;
    const requestedWorkspace = workspaceID;
    loading = true; error = ''; selected = null; editing = false;
    try {
      const result = await api.request<(Note & {content_truncated?:boolean}) | { note: Note;content_truncated?:boolean }>(notePath(note.id, requestedWorkspace));
      if (id === loadID && requestedWorkspace === workspaceID) {
        const item = 'note' in result ? result.note : result;
        if (!item?.id) throw new Error('Detail memori tidak valid.');
        selected = item;
        selectedTruncated=!!result.content_truncated;
      }
    } catch (e) { if (id === loadID) fail(e); }
    finally { if (id === loadID) loading = false; }
  }
  async function startNote(note?: Note) {
    if (!note) { creating = true; error = ''; message = ''; return; }
    const requestedWorkspace=workspaceID, requestedLoad=loadID;
    if(selectedTruncated){
      busy=true;
      try{note={...note,content:await loadFullContent(api.request,`/api/user/notes/${note.id}/content-page?${new URLSearchParams({workspace_id:requestedWorkspace})}`,note)};if(requestedWorkspace!==workspaceID || requestedLoad!==loadID || session!=='in')return;selectedTruncated=false;}
      catch(e){fail(e);return;}finally{busy=false;}
    }
    selected = note || null;
    editor = note ? { workspace_id: workspaceID, kind: note.kind, title: note.title, content: note.content, status: note.kind === 'skill' ? 'draft' : note.status, source: note.source } : { ...blankNote(), workspace_id: workspaceID };
    editing = true; error = ''; message = '';
  }
  function noteKindChanged() {
    editor.status = editor.kind === 'skill' ? 'draft' : 'unverified';
  }
  async function saveNote(event: SubmitEvent) {
    event.preventDefault();
    await action(async () => {
      const previous = selected;
      const result = await api.request<Note>(`/api/user/notes/stream?${new URLSearchParams({workspace_id:workspaceID})}`, 'POST',fullContentForm({...editor,project:current!.project},previous?{id:previous.id,expected_revision:previous.revision}:{}));
      editing = false; await loadView();
      if (result?.id) await openNote(result);
      message = previous ? 'Memori diperbarui.' : 'Memori dibuat.';
    });
  }
  async function createMemory(input: EditorInput): Promise<boolean> {
    let saved = false;
    await action(async () => {
      // The workspace, not a user-provided project, determines the write scope.
      const result = await api.request<Note>(`/api/user/notes/stream?${new URLSearchParams({workspace_id:workspaceID})}`, 'POST',fullContentForm(input));
      saved = true; creating = false;
      await loadView();
      if (result?.id) await openNote(result);
      message = 'Memori dibuat.';
    });
    return saved;
  }
  function userDownload(note:Note){return `/api/user/notes/${note.id}/download?${new URLSearchParams({workspace_id:workspaceID,revision:String(note.revision)})}`;}
</script>

{#snippet fullContentNotice(note:Note)}
  {#if selectedTruncated}<p class="hint" role="status">Yang ditampilkan hanya bagian awal. Catatan tersimpan lengkap; penyuntingan memuat seluruh isi terlebih dahulu.</p>{/if}
  <a href={userDownload(note)} download>Unduh Markdown lengkap</a>
{/snippet}

<svelte:head><title>Memona — Ruang kerja saya</title></svelte:head>
<a class="skip-link" href="#main">Lewati ke konten</a>
{#snippet brandMark()}<span class="brand-mark" aria-hidden="true"><Icon name="mark" /></span>{/snippet}
{#snippet navigation(mobile = false)}
  {#each views as item (item.id)}
    <button type="button" title={item.label} aria-current={view === item.id ? 'page' : undefined} disabled={busy} onclick={() => switchView(item.id)}><Icon name={item.icon} /><span class:sr-only={!mobile}>{mobile ? item.short : item.label}</span></button>
  {/each}
{/snippet}
<div class="user-dashboard">
  {#if session === 'checking'}
    <main id="main" class="center-state" tabindex="-1"><p role="status">Memeriksa sesi…</p></main>
  {:else if session === 'out'}
    <div class="utility-controls"><PwaControls /><ThemeControls fallback="system" /></div>
    <main id="main" class="login-wrap" tabindex="-1"><ThreeSpace login /><section class="login-card" aria-labelledby="login-title" data-reveal>
      <div class="brand">{@render brandMark()} memona</div>
      <h1 id="login-title">Masuk</h1>
      <p class="connection">Ruang pribadi dan tim</p>
      {#if error}<p class="inline-error" role="alert">{error}</p>{/if}
      {#if message}<p class="notice" role="status">{message}</p>{/if}
      <a class="user-primary-link primary full" href="/auth/google/start">Masuk dengan Google</a>
      <p class="hint"><a href="/">Masuk sebagai administrator</a></p>
    </section></main>
  {:else}
    <div class="admin-shell" class:ocean-home={view === 'graph'} class:with-roots={roots && view==='notes' && !editing}>
      {#if !(roots && view==='notes' && !editing) && view!=='graph'}<ThreeSpace />{/if}
      <main id="main" class="admin-workspace" tabindex="-1" bind:this={main!}>
        <div class="admin-topbar">
          <div class="brand admin-mobile-brand">{@render brandMark()} memona</div>
          <div class="admin-top-actions">
            <PwaControls />
            <button type="button" class="admin-refresh" aria-label="Muat ulang data" title="Muat ulang data" onclick={() => loadView()} disabled={loading || busy}><Icon name="refresh" /></button>
            <ThemeControls fallback="system" />
            <button type="button" class="admin-refresh workspace-logout" aria-label="Keluar" title="Keluar" disabled={busy} onclick={logout}><Icon name="logout" /></button>
          </div>
        </div>
        {#if !roots || view!=='notes' || editing}
        <header class="workspace-heading admin-page-heading" data-reveal="1">
          <div><h1>{viewTitle}</h1>{#if user}<p>{user.name || user.email}</p>{/if}</div>
          <div class="workspace-picker"><label for="workspace">Ruang kerja</label>
            <select id="workspace" value={workspaceID} onchange={changeWorkspace} disabled={busy}>
              {#each workspaces as workspace (workspace.id)}<option value={workspace.id}>{workspace.name}{workspace.id === personal?.id ? ' · Pribadi' : ''}</option>{/each}
            </select>
            {#if current?.role}<p class="hint">Peran: {current.role}</p>{/if}
          </div>
        </header>
        {/if}
        {#if error}<p class="alert" role="alert">{error}</p>{/if}
        {#if message}<p class="notice" role="status">{message}</p>{/if}
        {#if loading}<p role="status">Memuat data…</p>{/if}
        {#if view === 'notes'}
          {#if !roots}<div class="section-head"><button class="secondary" disabled={busy||editing} onclick={()=>roots=true}>Memory Roots</button><button class="button primary" type="button" aria-haspopup="dialog" onclick={() => startNote()} disabled={busy}>Memori baru</button></div>{/if}
          {#if creating}<MemoryModal {busy} {error} onclose={() => creating = false}>{#snippet children(close)}<NoteEditor scoped project={current?.project || ''} saving={busy} onsubmit={createMemory} oncancel={close} />{/snippet}</MemoryModal>{/if}
          {#if editing}
            <form class="panel form-grid" onsubmit={saveNote}>
              <h3>{selected ? 'Sunting memori' : 'Memori baru'}</h3>
              <label>Judul<input required maxlength="200" bind:value={editor.title}></label>
              <p class="hint">{selected ? 'Jenis dipertahankan. Pindahkan melalui daftar memori.' : 'Catatan baru masuk hub.'}</p>
              <label>Status<select bind:value={editor.status}>{#if editor.kind === 'skill'}<option value="draft">Draf</option>{:else}<option value="unverified">Belum diverifikasi</option><option value="verified">Terverifikasi</option>{/if}</select></label>
              <label>Sumber<input required bind:value={editor.source} placeholder="Asal informasi"></label>
              <label class="wide">Isi<textarea required rows="10" bind:value={editor.content}></textarea></label>
              <div class="form-actions"><button type="button" class="secondary" onclick={() => editing = false} disabled={busy}>Batal</button><button class="primary" disabled={busy} type="submit">{busy ? 'Menyimpan…' : 'Simpan memori'}</button></div>
            </form>
          {:else if roots}
            {#key workspaceID}
              <MemoryRoots {notes} {categories} {selected} {loading} {busy} truncated={selectedTruncated} scope={current?.name||'Ruang kerja'} onopen={openNote} onmore={editRoot} onmove={moveSelected} onchange={changeCategory} onlist={()=>roots=false} onadd={()=>startNote()} download={userDownload}>
                {#snippet workspace()}
                  <select aria-label="Ruang kerja" value={workspaceID} onchange={changeWorkspace} disabled={busy}>{#each workspaces as w}<option value={w.id}>{w.name} · {w.role}</option>{/each}</select>
                {/snippet}
              </MemoryRoots>
            {/key}
          {:else if selected}
            <article class="panel note-detail"><div class="section-head"><div><p class="note-caption">{kindLabels[selected.kind] || selected.kind} · Revisi {selected.revision}</p><h2>{selected.title}</h2></div><button type="button" class="secondary" onclick={() => selected = null}>Tutup</button></div><p class="hint">{statusLabel(selected.status)} · {date(selected.updated_at)} · Sumber: {selected.source}</p>{@render fullContentNotice(selected)}<pre class="note-body">{selected.content}</pre><button class="secondary" type="button" onclick={() => { if (selected) startNote(selected); }} disabled={busy}>Sunting</button></article>
          {/if}
          {#if !roots}
          {#if !loading && notes.length === 0}<p class="empty">Belum ada memori di ruang kerja ini.</p>{/if}
           {#key workspaceID}<WorkspaceCategories {categories} busy={busy || loading} bind:categoryFilter onchange={changeCategory} onfilter={() => picked = []} />{/key}
          <MemorySelection notes={notes.filter(n => !categoryFilter || (n.category || 'hub') === categoryFilter)} {categories} bind:picked {busy} onmove={moveSelected} />
           <ul class="item-list">{#each notes.filter(n => !categoryFilter || (n.category || 'hub') === categoryFilter) as note (note.id)}<li class="memory-list-row" class:memory-picked={picked.includes(note.id)}><label class="pilihan memory-row-check"><input class="cek" type="checkbox" bind:group={picked} value={note.id} disabled={busy} /><span class="sr-only">Pilih {note.title}</span></label><button type="button" class="item-button" onclick={() => openNote(note)}><strong>{note.title}</strong><span>{typesTree.path(note.category || 'hub') || note.category || 'hub'} · {statusLabel(note.status)} · {date(note.updated_at)}</span></button></li>{/each}</ul>
          {/if}
        {:else if view === 'graph'}
          {#snippet oceanMenu()}
            <label>Ruang kerja<select value={workspaceID} onchange={changeWorkspace} disabled={busy}>{#each workspaces as workspace}<option value={workspace.id}>{workspace.name}</option>{/each}</select></label>
            <button type="button" disabled={busy} onclick={()=>switchView('keys')}>MCP Server</button>
            <button type="button" disabled={busy} onclick={()=>switchView('teams')}>Tim & undangan</button>
            <button type="button" disabled={busy||loading} onclick={()=>loadView()}>Muat ulang</button>
            <button type="button" disabled={busy} onclick={logout}>Keluar</button>
          {/snippet}
          {#if selected}<MemoryModal title="Detail memori" closeLabel="Tutup memori" compact onclose={()=>selected=null}>{#snippet children()}{#if selected}<article class="panel note-detail" aria-label="Detail memori"><div class="section-head"><div><p class="note-caption">{kindLabels[selected.kind] || selected.kind} · Revisi {selected.revision}</p><h2>{selected.title}</h2></div></div><p class="hint">{statusLabel(selected.status)} · {date(selected.updated_at)} · Sumber: {selected.source}</p>{@render fullContentNotice(selected)}<pre class="note-body">{selected.content}</pre><button type="button" class="secondary" onclick={() => { view = 'notes'; startNote(selected!); }} disabled={busy}>Sunting di Memori</button></article>{/if}{/snippet}</MemoryModal>{/if}
          {#key workspaceID}<KnowledgeGraph menu={oceanMenu} data={graph} projects={[]} {loading} projectLoading={false} scoped suspended={!!selected} onnotes={()=>switchView('notes')} onsearch={(query) => { void searchGraph(query); }} onopen={(id) => { void openGraphNote(id); }} />{/key}
        {:else if view === 'keys'}
          <p class="lead">Buat kunci untuk menghubungkan MCP ke ruang kerja yang dipilih. Token baru hanya ditampilkan sekali.</p><p class="hint">Endpoint MCP: <code>{window.location.origin}/mcp</code>. Project untuk tool MCP: <code>{current?.project || '—'}</code>. Gunakan project ini saat menyimpan atau mencari memori di ruang kerja terpilih.</p><p class="hint">Batas awal: 100 kunci per akun, termasuk kunci yang dicabut.</p>
          {#if token}<section class="panel token-panel" aria-label="Token kunci baru"><h2>Salin token sekarang</h2><p>Jangan bagikan token ini. Setelah ditutup, token tidak dapat ditampilkan kembali.</p><code>{token}</code><button type="button" class="quiet" onclick={dismissToken}>Saya sudah menyimpan token</button></section>{/if}
          <form class="panel form-grid" onsubmit={createKey}><h2>Kunci baru</h2><label>Nama kunci<input required maxlength="100" bind:value={keyName}></label><DatePicker label="Kedaluwarsa (opsional)" bind:value={keyExpiry} /><fieldset class="wide"><legend>Izin</legend>{#each ['read', 'write'] as permission}<label class="pilihan"><input type="checkbox" class="cek" checked={keyPermissions.includes(permission)} onchange={() => togglePermission(permission)}>{permission}</label>{/each}</fieldset><div class="form-actions"><button class="button primary" type="submit" disabled={busy || !keyPermissions.length}>Buat kunci</button></div></form>
          <h2>Kunci Anda</h2>{#if !loading && listedKeys.length === 0}<p class="empty">Belum ada kunci yang belum dicabut.</p>{/if}
          <div class="key-list" aria-busy={loading}>{#if loading}<p class="empty">Memuat kunci akses…</p>{:else}{#each listedKeys as key (key.id)}<details class="workspace-key-row"><summary><span class="key-row-name">{key.name}</span><span class="badge key-row-status" class:revoked={!keyIsActive(key)}>{keyStatus(key)}</span></summary><div class="workspace-key-details"><p class="hint"><code>{key.prefix || key.id}</code> · {key.permissions.join(', ')}</p><p class="hint">Ruang kerja: {workspaces.find(w => w.id === key.workspace_id)?.name || key.workspace_id}</p><p class="hint">Kedaluwarsa: {key.expires_at ? date(key.expires_at) : 'Tidak ditentukan'}. Status aktif bukan berarti online.</p><button type="button" class="danger" onclick={() => revoke(key)} disabled={busy}>Cabut akses</button></div></details>{/each}{/if}</div>
        {:else}
          <div class="two-columns"><section class="panel"><h2>Buat tim</h2><p class="hint">Pisahkan pengetahuan bersama dari ruang pribadi. Batas awal: 10 tim yang dibuat per akun.</p><form class="form-grid" onsubmit={createTeam}><label>Nama tim<input required maxlength="100" bind:value={teamName}></label><button type="submit" class="button primary" disabled={busy}>Buat tim</button></form></section>
          <section class="panel"><h2>Undang anggota</h2>{#if canInvite}<p class="hint">Tambahkan undangan dalam aplikasi untuk alamat Google anggota tim {current?.name}; email otomatis belum dikirim.</p><form class="form-grid" onsubmit={invite}><label>Alamat email<input type="email" required autocomplete="email" bind:value={inviteEmail}></label><button type="submit" class="button primary" disabled={busy}>Buat undangan</button></form>{:else}<p class="hint">Pilih tim yang Anda kelola untuk mengundang anggota.</p>{/if}</section></div>
          <h2>Undangan untuk Anda</h2>{#if !loading && invitations.length === 0}<p class="empty">Tidak ada undangan.</p>{/if}
          <ul class="item-list">{#each invitations as invitation (invitation.id)}<li class="item-row"><div><strong>{invitation.workspace_name}</strong><span>{invitation.email}{invitation.status ? ` · ${invitation.status}` : ''}</span></div>{#if !invitation.status || invitation.status === 'pending'}<button type="button" class="button" onclick={() => accept(invitation.id)} disabled={busy}>Terima</button>{/if}</li>{/each}</ul>
        {/if}
      </main>
      <nav class="admin-bottom-nav slider" aria-label="Navigasi utama" use:slidingPill>{@render navigation(true)}</nav>
    </div>
  {/if}
</div>
