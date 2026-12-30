<script lang="ts">
  import { fullContentForm } from './lib/full-content';
  import { onMount, tick, untrack } from 'svelte';
  import Notes from './lib/components/Notes.svelte';
  import MemoryRoots from './lib/components/MemoryRoots.svelte';
  let roots = $state(true);
  function toggleRoots() {
    closeDetail(); roots = !roots;
    if (filters.project || filters.kind || filters.query) search('', '', '');
  }
  import ClearMemories from './lib/components/ClearMemories.svelte';
  import type { Category, CategoryAction } from './lib/types';
  let categories = $state<Category[]>([]);
  import Keys from './lib/components/Keys.svelte';
  import Projects from './lib/components/Projects.svelte';
  import type { Project, ProjectInput } from './lib/projects';
  import NoteDetail from './lib/components/NoteDetail.svelte';
  import NoteEditor from './lib/components/NoteEditor.svelte';
  import MemoryModal from './lib/components/MemoryModal.svelte';
  import type { NoteInput } from './lib/note-editor';
  import Icon from './lib/components/Icon.svelte';
  import Storage from './lib/components/Storage.svelte';
  import StorageFiles from './lib/components/StorageFiles.svelte';
  import type { StorageFiles as StorageFileReport } from './lib/types';
  import Graph from './lib/components/KnowledgeGraph.svelte';
  import { EMPTY_GRAPH, graphData } from './lib/graph';
  import type { StorageHealth, GraphData, KeyUsage } from './lib/types';
  import { createAPI, array, errorMessage, isStale, APIError } from './lib/api';
  import { date, type Note, type NoteDetail as Detail, type APIKey, type Activity, type View, type ConnectionInput } from './lib/types';
  import type { keyInput } from './lib/key-input';
  import { recentRevisions } from './lib/constellation';
  import { slidingPill } from './lib/sliding-pill';
  import { observeScrollChrome } from './lib/scroll-chrome';
  import ThemeControls from './lib/components/ThemeControls.svelte';
  import PwaControls from './lib/components/PwaControls.svelte';

  let endpoint = $state('');

  let session = $state<'checking' | 'out' | 'in'>('checking');
  let password = $state('');
  let authBusy = $state(false);
  let view = $state<View>('notes');
  let menuOpen = $state(false);
  const mobileReader = window.matchMedia('(max-width: 640px)');
  let narrowReader = $state(mobileReader.matches);
  let reading = $state(false);
  const collectionView = $derived(view === 'notes' || view === 'skills');
  let mobileMenuButton = $state<HTMLButtonElement>();
  let status = $state('Memeriksa sesi…');
  let error = $state('');
  let notes = $state<Note[]>([]);
  let projects = $state<string[]>([]);
  let registry = $state<Project[]>([]);
  let registrySaving = $state(false);
  let latestKeyID = $state('');
  let keys = $state<APIKey[]>([]);
  let keyNext = $state('');
  let keyCursors = $state<string[]>([]);
  let keyCursor = '';
  let keyUsage = $state<Record<string, KeyUsage>>({});
  let activity = $state<Activity[]>([]);
  let storage = $state<StorageHealth | null>(null);
  let storageFiles = $state<StorageFileReport | null>(null);
  let filesLoading = $state(false), filesError = $state('');
  let fileCursors = $state<string[]>([]), fileCursor = '', filesRequestID = 0;
  let graph = $state<GraphData>(EMPTY_GRAPH);
  let graphFilters = { query: '', project: '', archived: false };
  let loading = $state(false);
  let projectLoading = $state(false);
  let saving = $state(false);
  let token = $state('');
  let detailOpen = $state(false);
  let selectedNote = $state('');
  let returnToRow = '';
  let detail = $state<Detail | null>(null);
  let recent = $state<Note[]>([]);
  let detailLoading = $state(false);
  let detailSaving = $state(false);
  let detailError = $state('');
  let creating = $state(false);
  let contentSaving = $state(false);
  const navLocked = $derived(saving || registrySaving || contentSaving || detailSaving);
  let passwordField = $state<HTMLInputElement>();
  let main = $state<HTMLElement>();
  let requestID = 0;
  let detailID = 0;
  let filters = $state({ query: '', project: '', kind: '' });
  const titles: Record<View, string> = {
    notes: 'Semua memori', skills: 'Pustaka skill', keys: 'MCP Server', activity: 'Aktivitas', storage: 'Penyimpanan', graph: 'Knowledge Graph', projects: 'Proyek',
  };
  const mobileViews = [{ name: 'notes', label: 'Memori' }, { name: 'graph', label: 'Graf' }] as const;
  const otherViews = ['projects', 'keys', 'activity', 'storage'] as const;
  const api = createAPI(() => { signedOut(); status = 'Sesi berakhir. Silakan masuk kembali.'; });
  function showError(e: unknown) { if (!isStale(e)) error = errorMessage(e); }
  function signedOut() {
    filesRequestID++; storageFiles = null; filesLoading = false; filesError = ''; fileCursors = []; fileCursor = '';
    api.reset(); requestID++;
    creating = false; contentSaving = false;
    registry = []; registrySaving = false; latestKeyID = '';
    keyNext = ''; keyCursors = []; keyCursor = '';
    closeDetail(); menuOpen = false; detailSaving = false;
    session = 'out'; password = ''; token = ''; endpoint = '';
    notes = []; categories = []; keys = []; keyUsage = {}; activity = []; projects = []; storage = null;
    graph = EMPTY_GRAPH; graphFilters = { query: '', project: '', archived: false };
    filters = { query: '', project: '', kind: '' }; loading = false; saving = false;
    void tick().then(() => passwordField?.focus());
  }
  async function signedIn(data: { csrf: string }) {
    if (!data || typeof data.csrf !== 'string' || !data.csrf) throw new Error('Sesi tidak valid: token CSRF tidak tersedia. Silakan masuk kembali.');
    api.setSession(data.csrf); session = 'in'; password = ''; error = '';
    view = 'notes'; filters = { query: '', project: '', kind: '' };
    await Promise.all([loadView(), loadProjects()]);
  }
  async function login(event: SubmitEvent) {
    event.preventDefault(); authBusy = true; error = ''; status = 'Memverifikasi kata sandi…';
    try { await signedIn(await api.request('/api/login', 'POST', { password })); }
    catch (e) { showError(e); status = 'Masuk belum berhasil.'; await tick(); passwordField?.focus(); }
    finally { password = ''; authBusy = false; }
  }
  async function logout() {
    authBusy = true; error = ''; token = '';
    try { await api.request('/api/logout', 'POST', {}); signedOut(); status = 'Anda sudah keluar.'; }
    catch (e) { showError(e); status = 'Keluar belum terkonfirmasi oleh server. Coba lagi.'; }
    finally { authBusy = false; }
  }
  async function loadProjects() {
    projectLoading = true;
    try {
      categories = array(await api.request<Category[]>('/api/categories'));
      const [slugs, entries] = await Promise.all([
        api.request<string[] | null>('/api/projects'), api.request<Project[] | null>('/api/project-registry'),
      ]);
      registry = array(entries);
      projects = [...new Set([...array(slugs), ...registry.filter(p => !p.archived).map(p => p.slug)])].sort();
    }
    catch (e) { showError(e); }
    finally { projectLoading = false; }
  }
  async function loadView(keyPageCursor = '') {
    filesRequestID++; storageFiles = null; filesLoading = false; filesError = ''; fileCursors = []; fileCursor = '';
    const id = ++requestID;
    loading = true; error = ''; status = 'Memuat data…';
    // Never leave previous results presented as current after a failed request.
    notes = []; keys = []; keyNext = ''; keyUsage = {}; activity = []; storage = null; graph = EMPTY_GRAPH;
    if (!keyPageCursor) { keyCursors = []; keyCursor = ''; }
    try {
      if (view === 'projects') {
        const entries = await api.request<Project[] | null>('/api/project-registry');
        if (id !== requestID) return;
        registry = array(entries); status = `${registry.length} proyek terdaftar.`;
      } else if (view === 'graph') {
        const params = new URLSearchParams({ project: graphFilters.project, q: graphFilters.query, archived: String(graphFilters.archived), limit: '500' });
        const result = await api.request<unknown>(`/api/graph?${params}`);
        if (id !== requestID) return;
        graph = graphData(result); status = `${graph.nodes.length} memori dan ${graph.edges.length} relasi dimuat.${graph.truncated ? ' Hasil dibatasi.' : ''}`;
      } else if (view === 'storage') {
        let report: StorageHealth;
        try { report = await api.request<StorageHealth>('/api/storage-health'); }
        finally { if (id === requestID) void loadStorageFiles(); }
        if (id !== requestID) return;
        storage = report; status = `Pemeriksaan penyimpanan: ${report.status}.`;
      } else if (view === 'keys') {
        const [result, info] = await Promise.all([
          api.request<{ items: APIKey[]; next_cursor: string; usage: Record<string, KeyUsage> }>(`/api/keys-page?${new URLSearchParams({ limit: '50', cursor: keyPageCursor })}`),
          api.request<{ mcp_endpoint: string }>('/api/server-info'),
        ]);
        if (id !== requestID) return;
        keys = array(result.items); keyNext = result.next_cursor; keyCursor = keyPageCursor; keyUsage = result.usage; endpoint = info.mcp_endpoint; status = `${keys.length} kunci API pada halaman ini.${keyNext ? ' Masih ada halaman berikutnya.' : ''}`;
      } else if (view === 'activity') {
        const result = array(await api.request<Activity[] | null>('/api/activity'));
        if (id !== requestID) return;
        activity = result; status = `${activity.length} aktivitas dimuat.`;
      } else {
        const params = new URLSearchParams({ q: filters.query, project: filters.project, kind: view === 'skills' ? 'skill' : '', category: filters.kind });
        const result = array(await api.request<Note[] | null>(`/api/notes?${params}`));
        if (id !== requestID) return;
        notes = result; status = `${notes.length} memori ditemukan.`;
      }
    } catch (e) {
      if (id !== requestID || isStale(e)) return;
      showError(e); status = 'Data gagal dimuat. Gunakan Muat ulang data untuk mencoba kembali.';
    } finally { if (id === requestID) loading = false; }
  }
  function changeKeyPage(next: boolean) {
    if (loading || saving || token) return;
    if (next && keyNext) { const cursor = keyNext; keyCursors = [...keyCursors, keyCursor]; void loadView(cursor); }
    else if (!next && keyCursors.length) { const cursor = keyCursors[keyCursors.length - 1]; keyCursors = keyCursors.slice(0, -1); void loadView(cursor); }
  }
  async function loadStorageFiles(cursor = '', cursors: string[] = []) {
    const id = ++filesRequestID;
    filesLoading = true; filesError = ''; storageFiles = null;
    try {
      const report = await api.request<StorageFileReport>(`/api/storage-files?${new URLSearchParams({ cursor })}`);
      if (id !== filesRequestID) return;
      storageFiles = report; fileCursor = cursor; fileCursors = cursors;
    } catch (e) { if (id === filesRequestID && !isStale(e)) filesError = errorMessage(e); }
    finally { if (id === filesRequestID) filesLoading = false; }
  }
  function changeFilePage(next: boolean) {
    if (filesLoading || navLocked) return;
    if (next && storageFiles?.next_cursor) void loadStorageFiles(storageFiles.next_cursor, [...fileCursors, fileCursor]);
    else if (!next && fileCursors.length) void loadStorageFiles(fileCursors[fileCursors.length - 1], fileCursors.slice(0, -1));
  }
  async function switchView(next: View) {
    if (saving || registrySaving || contentSaving || detailSaving) { status = 'Tunggu sampai perubahan selesai sebelum berpindah menu.'; return; }
    if (next === view) {
      if (menuOpen) closeMenu();
      else if (collectionView && narrowReader && reading) await backToCollection();
      return;
    }
    if (token && next !== 'keys' && !window.confirm('Token baru akan ditutup. Sudah menyimpannya dengan aman?')) return;
    if (next !== 'keys') token = '';
    closeDetail(); creating = false;
    view = next; filters = { query: '', project: '', kind: '' };
    graphFilters = { query: '', project: '', archived: false };
    menuOpen = false;
    const loaded = loadView();
    await tick(); main?.focus();
    main?.scrollIntoView({ block: 'start' });
    await loaded;
  }
  function search(query: string, project: string, kind: string) {
    if ((!narrowReader || !reading) && !detailSaving && !contentSaving && (query !== filters.query || project !== filters.project || kind !== filters.kind)) closeDetail();
    filters = { query, project, kind }; void loadView();
  }
  function searchGraph(query: string, project: string, archived: boolean) { graphFilters = { query, project, archived }; void loadView(); }
  async function openNote(id: string, { focus = false, keep = false } = {}) {
    const request = ++detailID;
    selectedNote = id;
    detailOpen = !collectionView || (roots && view === 'notes' && (detailOpen || focus));
    if (!keep) { detail = null; recent = []; }
    detailLoading = true; detailError = '';
    try {
      const result = await api.request<Detail>(`/api/notes/${encodeURIComponent(id)}?history=paged`);
      if (request !== detailID) return;
      if (!result || !result.note || typeof result.html !== 'string') throw new Error('Detail memori tidak valid. Tutup dan buka kembali.');
      result.history = array(result.history); detail = result;
      recent = recentRevisions(result.note, result.history);
    } catch (e) {
      if (request === detailID && !isStale(e)) { detail = null; recent = []; detailError = errorMessage(e); }
    }
    finally { if (request === detailID) detailLoading = false; }
    if (focus && request === detailID && collectionView && !detailError) {
      await tick();
      if (request === detailID) {
        document.getElementById('detail-title')?.focus({ preventScroll: narrowReader });
        if (narrowReader) window.scrollTo(0, 0);
      }
    }
  }
  function readNote(id: string, fromList = false) {
    if (detailSaving || contentSaving || (detailLoading && !fromList)) return;
    if (collectionView && !(roots && view === 'notes')) {
      if (fromList) returnToRow = id;
      reading = true;
    }
    void openNote(id, { focus: true });
  }
  function previewNote(id: string) {
    // Called by the list effect; the preview request should not subscribe it to detail state.
    untrack(() => { void openNote(id); });
  }
  function closeDetail() {
    detailID++; detailOpen = false; selectedNote = ''; detail = null; recent = [];
    reading = false; detailLoading = false; detailError = ''; returnToRow = '';
  }
  async function backToCollection() {
    reading = false;
    await tick();
    (document.getElementById(`row-${returnToRow}`) || document.getElementById('results-heading'))?.focus();
  }
  function refresh() { void loadView(); void loadProjects(); }
  async function changeCategory(action: CategoryAction, id: string, name: string, parentID?: string) {
    saving = true; error = '';
    try { categories = await api.request<Category[]>('/api/categories', 'POST', { action, id, name, parent_id: parentID }); status = 'Jenis catatan diperbarui.'; return true; }
    catch (e) { showError(e); return false; } finally { saving = false; }
  }
  async function clearMemories(confirmation: string) {
    if (navLocked || confirmation !== 'KOSONGKAN SEMUA MEMORI') return false;
    saving = true; error = '';
    try { await api.request('/api/notes-clear', 'POST', { confirmation }); requestID++; loading = false; closeDetail(); notes = []; graph = EMPTY_GRAPH; storage = null; filesRequestID++; storageFiles = null; filesLoading = false; fileCursors = []; fileCursor = ''; if (view === 'storage') void loadStorageFiles(); status = 'Seluruh catatan dan histori telah dihapus permanen.'; return true; }
    catch (e) { showError(e); return false; } finally { saving = false; }
  }
  async function moveCategories(selected: Note[], category: string) {
    detailSaving = true; error = ''; let moved = 0;
    try { for (const n of selected) { await api.request(`/api/notes/${encodeURIComponent(n.id)}/category`, 'POST', { expected_revision: n.revision, category }); moved++; } closeDetail(); await loadView(); status = `${moved} catatan dipindahkan.`; }
    catch (e) { showError(e); status = `${moved} catatan sudah dipindahkan; sisanya belum. Muat ulang sebelum mencoba lagi.`; }
    finally { detailSaving = false; }
  }
  async function loadHistory(before: number) {
    if (!detail || detailLoading || detailSaving) return;
    const id = detail.note.id, request = detailID;
    detailSaving = true; detailError = '';
    try {
      const page = await api.request<{ items: Note[]; next_before: number }>(`/api/notes/${encodeURIComponent(id)}/history-page?${new URLSearchParams({ before: String(before), limit: '20' })}`);
      if (request !== detailID || !detail || detail.note.id !== id) return;
      if (!Array.isArray(page.items) || !Number.isInteger(page.next_before)) throw new Error('Halaman riwayat tidak valid.');
      detail = { ...detail, history: page.items, history_next_before: page.next_before };
    } catch (e) { if (request === detailID && !isStale(e)) detailError = errorMessage(e); }
    finally { if (request === detailID) detailSaving = false; }
  }
  async function restoreSkillContent(revision: number) {
    if (!detail || detailSaving || detailLoading || detail.note.kind !== 'skill') return;
    const note = detail.note, request = detailID;
    if (!window.confirm(`Salin judul, isi, dan sumber revisi ${revision} menjadi revisi skill baru berstatus draf? Relasi saat ini dipertahankan. Publikasi harus ditinjau terpisah.`)) return;
    detailSaving = true; detailError = '';
    try {
      await api.request(`/api/notes/${encodeURIComponent(note.id)}/restore-skill-content`, 'POST', { expected_revision: note.revision, source_revision: revision });
      if (request === detailID) await openNote(note.id, { keep: true, focus: true });
      if (session === 'in') await loadView();
    } catch (e) { if (request === detailID && !isStale(e)) detailError = errorMessage(e); }
    finally { if (session === 'in') detailSaving = false; }
  }
  async function checkDuplicates(input: NoteInput, excludeID: string): Promise<import('./lib/types').DuplicateCandidate[]> {
    const result = await api.request<{ candidates: import('./lib/types').DuplicateCandidate[] }>('/api/duplicate-candidates', 'POST', { project: input.project, title: input.title, content: input.content, exclude_id: excludeID });
    if (!Array.isArray(result.candidates)) throw new Error('Respons kandidat tidak valid.');
    return result.candidates;
  }
  async function saveContent(input: NoteInput, create = false): Promise<boolean> {
    if (contentSaving || detailSaving || (!create && (detailLoading || !detail))) return false;
    const note = detail?.note, request = detailID;
    contentSaving = true;
    if (!create) detailSaving = true;
    error = ''; detailError = '';
    try {
      const result = await api.request<Note>('/api/notes/stream', 'POST', fullContentForm(input,create ? {} : {id:note!.id,expected_revision:note!.revision}));
      if (create) creating = false;
      if (session === 'in') {
        await Promise.all([loadView(), loadProjects()]);
        if (create) returnToRow = result.id;
        if (create && collectionView && !(roots && view === 'notes')) reading = true;
        if (create || request === detailID) await openNote(result.id, { keep: !create, focus: true });
      }
      return true;
    } catch (e) {
      if (!isStale(e)) {
        if (create) showError(e);
        else if (request === detailID) detailError = errorMessage(e);
      }
      return false;
    } finally { contentSaving = false; if (!create) detailSaving = false; }
  }
  async function saveConnections(input: ConnectionInput): Promise<boolean> {
    if (!detail || detailSaving || detailLoading) return false;
    const note = detail.note, request = detailID;
    detailSaving = true; detailError = '';
    try {
      await api.request(`/api/notes/${encodeURIComponent(note.id)}/connections`, 'POST', { expected_revision: note.revision, ...input });
      if (request === detailID) await openNote(note.id, { keep: true, focus: true });
      if (session === 'in') await loadView();
      return true;
    } catch (e) {
      if (request === detailID && !isStale(e)) detailError = errorMessage(e);
      return false;
    } finally { detailSaving = false; }
  }
  async function changeNote(action: 'publish' | 'archive' | 'restore') {
    if (!detail || detailSaving || detailLoading) return;
    const note = detail.note;
    const message = action === 'archive' ? `Arsipkan “${note.title}”? Data tetap disimpan dan dapat dipulihkan.` : action === 'restore' ? `Pulihkan “${note.title}” dari arsip?` : `Terbitkan “${note.title}” revisi ${note.revision} sebagai skill? Pastikan Anda sudah meninjau pemicu penggunaan, kompatibilitas harness, sumber dan bukti pengujian. Publikasi bukan bukti skill aman atau telah diuji otomatis.`;
    if (!window.confirm(message)) return;
    const request = detailID;
    detailSaving = true; detailError = '';
    try {
      await api.request(`/api/notes/${encodeURIComponent(note.id)}/${action}`, 'POST', { expected_revision: note.revision });
      if (request === detailID) await openNote(note.id, { keep: true, focus: true });
      if (session === 'in') await loadView();
    } catch (e) {
      if (request === detailID && !isStale(e)) detailError = e instanceof APIError && e.status === 409 ? 'Revisi sudah berubah. Buka kembali catatan sebelum mencoba lagi.' : errorMessage(e);
    } finally { detailSaving = false; }
  }
  async function createKey(input: ReturnType<typeof keyInput>): Promise<boolean> {
    saving = true; error = '';
    try {
      const result = await api.request<{ token: string; key: APIKey }>('/api/keys', 'POST', input);
      if (!result || typeof result.token !== 'string' || !result.token) throw new Error('Server tidak mengembalikan token. Periksa daftar kunci sebelum mencoba lagi.');
      token = result.token;
      latestKeyID = result.key?.id || '';
      if (view === 'keys') await loadView();
      status = 'Kunci dibuat. Token tersedia sekali; simpan sekarang.'; return true;
    } catch (e) { showError(e); return false; }
    finally { saving = false; }
  }
  async function revokeKey(key: APIKey) {
    saving = true; error = '';
    try {
      await api.request(`/api/keys/${encodeURIComponent(key.id)}/revoke`, 'POST', {});
      await loadView();
    }
    catch (e) { showError(e); throw e; }
    finally { saving = false; }
  }
  async function saveProject(input: ProjectInput): Promise<void> {
    registrySaving = true; error = '';
    try {
      const result = await api.request<Project>('/api/project-registry', 'POST', input);
      registry = [...registry.filter(p => p.slug !== result.slug), result].sort((a, b) => a.slug.localeCompare(b.slug));
      await loadProjects(); status = `Metadata proyek ${result.slug} disimpan.`;
    } catch (e) { showError(e); throw e; }
    finally { registrySaving = false; }
  }
  onMount(() => {
    const layout = window.matchMedia('(max-width: 850px)');
    function updateLayout() { if (!layout.matches) menuOpen = false; }
    function updateReader() { narrowReader = mobileReader.matches; }
    const stopScroll = observeScrollChrome();
    updateLayout();
    layout.addEventListener('change', updateLayout);
    mobileReader.addEventListener('change', updateReader);
    void api.request<{ csrf: string }>('/api/session').then(signedIn).catch(e => {
      signedOut(); status = 'Silakan masuk untuk melanjutkan.';
      if (!(e instanceof APIError && e.status === 401)) showError(e);
    });
    return () => { stopScroll(); layout.removeEventListener('change', updateLayout); mobileReader.removeEventListener('change', updateReader); api.reset(); };
  });
  function closeMenu() { menuOpen = false; mobileMenuButton?.focus(); }
  async function toggleMenu() {
    if (menuOpen) { closeMenu(); return; }
    menuOpen = true;
    await tick();
    document.querySelector<HTMLButtonElement>('.admin-menu button')?.focus();
  }
  function closeMenuOnEscape(event: KeyboardEvent) {
    if (event.key === 'Escape' && menuOpen && !detailOpen) closeMenu();
  }
</script>

<svelte:window onkeydown={closeMenuOnEscape} />
<a class="skip-link" href="#main">Lewati ke konten</a>
<p class="sr-only" role="status" aria-live="polite">{status}</p>
{#snippet brandMark()}<span class="brand-mark" aria-hidden="true"><Icon name="mark" /></span>{/snippet}
{#if session === 'out'}
  <div class="utility-controls"><PwaControls /><ThemeControls /></div>
  <main id="main" class="login-wrap admin-login" aria-labelledby="login-title" tabindex="-1">
    <div class="login-card" data-reveal>
      <div class="brand">{@render brandMark()} memona</div>
      <h1 id="login-title">Masuk</h1>
      {#if error}<p class="inline-error" role="alert">{error}</p>{/if}
      <form onsubmit={login}><label for="password">Kata sandi administrator</label><input id="password" bind:this={passwordField!} bind:value={password} type="password" autocomplete="current-password" required><button type="submit" class="primary full" disabled={authBusy}>{authBusy ? 'Memverifikasi…' : 'Masuk ke ruang memori'}</button></form>
      <p class="hint">Untuk ruang pribadi atau tim, <a href="/workspace">masuk dengan Google</a>.</p>
    </div>
  </main>
{:else if session === 'checking'}
  <main id="main" class="admin-login login-wrap" tabindex="-1"><p>Memeriksa sesi…</p></main>
{:else if session === 'in'}
  <div class="admin-shell" class:with-roots={roots && view==='notes'}>
    <aside class="admin-rail" aria-label="Ruang kerja">
      <div class="brand">{@render brandMark()}<span class="sr-only">Memona</span></div>
      <nav class="slider" aria-label="Navigasi utama" use:slidingPill>
        {#each [...mobileViews.map(item => item.name), ...otherViews] as name (name)}
          <button type="button" class:rail-divider={name === 'keys'} title={titles[name]} aria-current={view === name ? 'page' : undefined} disabled={navLocked} onclick={() => switchView(name)}><Icon name={name === 'keys' ? 'key' : name} /><span class="sr-only">{titles[name]}</span></button>
        {/each}
      </nav>
      <button type="button" class="rail-logout" title="Keluar" disabled={authBusy || navLocked} onclick={logout}><Icon name="logout" /><span class="sr-only">Keluar</span></button>
    </aside>
    <main id="main" class="admin-workspace" class:graph-workspace={view === 'graph'} class:mobile-reading={collectionView && reading} tabindex="-1" inert={menuOpen} bind:this={main!}>
      <div class="admin-topbar">
        <div class="admin-crumb" data-reveal><Icon name="projects" /><span>Ruang kerja</span><span aria-hidden="true">/</span><strong>{view === 'notes' ? 'Memori' : titles[view]}</strong></div>
        <div class="brand admin-mobile-brand">{@render brandMark()} memona</div>
        <div class="admin-top-actions">
          <PwaControls />
          <button type="button" class="admin-refresh" aria-label="Muat ulang data" title="Muat ulang data" disabled={loading || detailLoading || navLocked} onclick={refresh}><Icon name="refresh" /></button>
          <ThemeControls />
        </div>
      </div>
      {#if !roots || view!=='notes'}
      <header class="admin-page-heading" data-reveal="1">
        {#if view==='notes'}<button class="secondary" disabled={navLocked} onclick={toggleRoots}>Memory Roots</button>{/if}
        <div><h1>{titles[view]}</h1>
          {#if collectionView}<p>{loading ? 'Memuat daftar…' : error ? 'Daftar belum tersedia.' : `${notes.length} ${view === 'skills' ? 'skill' : 'memori'} di ${new Set(notes.map(note => note.project)).size} proyek`}</p>{/if}
        </div>
        {#if collectionView}<button type="button" class="primary new-note" aria-haspopup="dialog" disabled={navLocked} onclick={() => { error = ''; creating = true; }}><Icon name="plus" /><span>Memori baru</span></button>{/if}
      </header>
      {/if}
      {#if error}<p id="error" role="alert">{error}</p>{/if}
      {#if collectionView}
        {#if creating}<MemoryModal busy={contentSaving} {error} onclose={() => { creating = false; }}>{#snippet children(close)}<NoteEditor saving={contentSaving} project={filters.project} onduplicates={checkDuplicates} onsubmit={input => saveContent(input, true)} oncancel={close} />{/snippet}</MemoryModal>{/if}
        {#if roots && view==='notes'}
          <MemoryRoots {notes} {categories} {projects} project={filters.project} onproject={p=>search('',p,'')} scope={filters.project||'Semua proyek'} selected={detail?.note||null} truncated={detail?.content_truncated} loading={loading||detailLoading} busy={navLocked} onopen={n=>previewNote(n.id)} onmore={n=>readNote(n.id)} onmove={moveCategories} onchange={changeCategory} onlist={toggleRoots} onadd={()=>{error='';creating=true;}}/>
          {#if detailError && !detailOpen}<p role="alert">{detailError}</p>{/if}
        {:else}
        {#key view}
          <Notes {notes} {categories} oncategorychange={changeCategory} onmove={moveCategories} {projects} {loading} {projectLoading} skills={view === 'skills'} {reading} selected={selectedNote} busy={saving || detailSaving || contentSaving} preview={!narrowReader} onsearch={search} onopen={id => readNote(id, true)} onpreview={previewNote}>
            {#snippet reader()}
              {#if selectedNote}
                {#key selectedNote}
                  <NoteDetail embedded narrow={narrowReader} {detail} {recent} loading={detailLoading} saving={detailSaving || contentSaving} error={detailError} onclose={backToCollection} onretry={() => openNote(selectedNote, { focus: true })} onchange={changeNote} onopen={readNote} onhistory={loadHistory} onrestoreskill={restoreSkillContent} onduplicates={checkDuplicates} onsaveconnections={saveConnections} onsavecontent={input => saveContent(input)} />
                {/key}
              {:else}
                <section class="note-reader reader-placeholder" aria-label="Pembaca memori"><Icon name="notes" /><h2>Pilih memori</h2><p class="muted">Isi, riwayat, dan relasi memori akan tampil di sini.</p></section>
              {/if}
            {/snippet}
          </Notes>
        {/key}
        {/if}
      {:else if view === 'graph'}
        <Graph data={graph} {projects} {loading} {projectLoading} suspended={detailOpen} onsearch={searchGraph} onopen={readNote} />
      {:else if view === 'keys'}
        <Keys {keys} {keyUsage} {loading} {saving} {token} {endpoint} {error} {latestKeyID} projectOptions={projects} oncreate={createKey} onrevoke={revokeKey} ondismiss={() => { token = ''; status = 'Token ditutup dan tidak dapat ditampilkan kembali.'; }} onstatus={message => status = message} />
        <nav aria-label="Halaman kunci API" class="actions"><button type="button" class="secondary" disabled={loading || saving || !!token || !keyCursors.length} onclick={() => changeKeyPage(false)}>Sebelumnya</button><button type="button" class="secondary" disabled={loading || saving || !!token || !keyNext} onclick={() => changeKeyPage(true)}>Berikutnya</button></nav>
        <p class="hint">Maksimal 50 key per halaman. Muat ulang untuk melihat key baru. Pemilihan pengganti rotasi memerlukan key pengganti pada halaman yang dimuat; key yang tidak terlihat bukan berarti dicabut.</p>
      {:else if view === 'projects'}
        <Projects entries={registry} knownSlugs={projects} {loading} saving={registrySaving} onsave={saveProject} />
      {:else if view === 'storage'}
        <Storage report={storage} {loading} onrefresh={() => { void loadView(); }} />
        <ClearMemories busy={navLocked || loading} onclear={clearMemories} />
        <StorageFiles report={storageFiles} loading={filesLoading} error={filesError} onrefresh={() => { void loadStorageFiles(); }} onpage={changeFilePage} hasPrevious={fileCursors.length > 0} />
      {:else}
        <section aria-labelledby="activity-heading"><h2 id="activity-heading">Aktivitas</h2><div class="stack" aria-busy={loading}>
          {#if loading}<p class="empty-state">Memuat aktivitas…</p>{:else}{#each activity as entry}<article class="activity-item"><p class="activity-time">{date(entry.time)}</p><h3>{entry.action}</h3><p class="muted">Pelaku: {entry.actor || '—'} · Target: {entry.target || '—'}</p></article>{:else}<p class="empty-state">Belum ada aktivitas yang tercatat.</p>{/each}{/if}
        </div></section>
      {/if}
    </main>
    {#if menuOpen}
      <button type="button" class="admin-menu-scrim" aria-label="Tutup menu navigasi" tabindex="-1" onclick={closeMenu}></button>
    {/if}
    <nav class="admin-bottom-nav slider" aria-label="Navigasi utama" use:slidingPill>
      {#each mobileViews as item (item.name)}
        <button type="button" aria-current={view === item.name ? 'page' : undefined} disabled={navLocked} onclick={() => switchView(item.name)}><Icon name={item.name} />{item.label}</button>
      {/each}
      <button type="button" aria-expanded={menuOpen} aria-controls="admin-menu" class:current={otherViews.some(item => item === view)} bind:this={mobileMenuButton!} onclick={toggleMenu}><Icon name={menuOpen ? 'close' : 'more'} />Lainnya</button>
    </nav>
    <nav id="admin-menu" class="admin-menu" aria-label="Navigasi lainnya" hidden={!menuOpen}>
      {#each otherViews as name (name)}
        <button type="button" aria-current={view === name ? 'page' : undefined} disabled={navLocked} onclick={() => switchView(name)}><Icon name={name === 'keys' ? 'key' : name} />{titles[name]}</button>
      {/each}
      <button type="button" disabled={authBusy || navLocked} onclick={logout}><Icon name="logout" />Keluar</button>
    </nav>
  </div>
{/if}
{#if detailOpen && session === 'in'}<NoteDetail {detail} contentFirst={view === 'graph'} loading={detailLoading} saving={detailSaving || contentSaving} error={detailError} onclose={closeDetail} onchange={changeNote} onopen={readNote} onhistory={loadHistory} onrestoreskill={restoreSkillContent} onduplicates={checkDuplicates} onsaveconnections={saveConnections} onsavecontent={input => saveContent(input)} />{/if}
