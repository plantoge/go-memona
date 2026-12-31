<script lang="ts">
  import { tick, type Snippet } from 'svelte';
  import { animate } from 'motion';
  import { kindLabels, type GraphData } from '../types';
  import HudScene from './HudScene.svelte';
  import { oceanSpecies, oceanSpeciesInfo } from '../ocean-species';
  import Icon from './Icon.svelte';

  let { menu, covered=false, onrefresh, data, projects, loading, projectLoading, suspended = false, scoped = false, onsearch, onopen, onpreview }: {
    menu: Snippet; covered?:boolean; onrefresh:()=>void; data: GraphData; projects: string[]; loading: boolean; projectLoading: boolean; suspended?: boolean; scoped?: boolean;
    onsearch: (query: string, project: string, archived: boolean) => void; onopen: (id: string) => void; onpreview?: (id:string) => Promise<string>;
  } = $props();
  const uid = $props.id();
  let expanded = $state(false);
  function enter(el:HTMLElement){
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
      const a=animate(el,{opacity:[0,1],y:[-8,0]},{duration:.24});
      return {destroy(){a.stop();}};
    }
  }
  let query = $state(''), project = $state(''), archived = $state(false);
  let kind = $state(''), relation = $state('all'), labels = $state(false), paused = $state(false);
  let hideLinks = $state(false);
  let filtersOpen = $state(false), searchOpen = $state(false);
  let canvas = $state<HudScene>();
  let selectedID=$state(''), preview=$state(''), previewState=$state<'loading'|'error'|'ready'>('ready');
  let inspector=$state<HTMLElement>();
  let returnFocus:HTMLElement|undefined;
  let filterButton: HTMLButtonElement, filterArea: HTMLDivElement;
  let searchInput = $state<HTMLInputElement>(), searchArea: HTMLDivElement;
  let resultsPanel = $state<HTMLDivElement>();
  let kindInput = $state<HTMLSelectElement>();

  const visible = $derived(new Set(data.nodes.filter(n=>!kind || n.kind===kind).map(n=>n.id)));
  const filtered = $derived({
    ...data,
    nodes: data.nodes.filter(n => !kind || n.kind === kind),
    edges: data.edges.filter(e => visible.has(e.from) && visible.has(e.to) && (relation === 'all' || e.type === relation)),
  });
  const layout = $derived(filtered);
  const selected = $derived(filtered.nodes.find(n=>n.id===selectedID));
  const peers = $derived.by(()=>{
    const ids=new Set(filtered.edges.flatMap(e=>e.from===selectedID?[e.to]:e.to===selectedID?[e.from]:[]));
    ids.delete(selectedID);
    return filtered.nodes.filter(n=>ids.has(n.id));
  });
  const term = $derived(query.trim().toLocaleLowerCase());
  const matches = $derived((term ? filtered.nodes.filter(n => n.title.toLocaleLowerCase().includes(term)) : filtered.nodes).slice(0, 20));
  const suggestions = $derived(searchOpen);
  const filterCount = $derived(Number(!!kind) + Number(relation !== 'all') + Number(labels) + Number(archived) + Number(hideLinks));
  let retry=$state(0), submitted=$state('');

  $effect(()=>{
    if(covered||!selected||!onpreview)return;
    const id=selected.id;
    void retry;
    let active=true;
    preview='';previewState='loading';
    void onpreview(id).then(content=>{if(active){preview=content.trim().slice(0,420);previewState='ready';}}).catch(()=>{if(active)previewState='error';});
    return ()=>{active=false;};
  });
  $effect(()=>{
    if(!submitted||loading)return;
    const q=submitted;submitted='';
    const match=filtered.nodes.find(n=>n.title.toLocaleLowerCase().includes(q));
    if(match)void tick().then(()=>{if(!covered)void open(match.id);});
  });
  function search() {
    searchOpen = false;
    submitted=term;
    onsearch(query.trim(), scoped ? '' : project, scoped ? false : archived);
  }
  async function open(id: string) {
    if (!id || loading || covered) return;
    if(!selected) returnFocus=document.activeElement instanceof HTMLElement&&!searchArea?.contains(document.activeElement)?document.activeElement:searchArea?.querySelector('button')??undefined;
    selectedID=id;
    expanded=false;searchOpen=false;filtersOpen=false;
    await tick();inspector?.focus();
  }
  function closeInspector(){selectedID='';returnFocus?.focus();}
  function reset(){closeInspector();canvas?.reset();}
  async function toggleFilters() {
    searchOpen = false;
    filtersOpen = !filtersOpen;
    if (filtersOpen) { await tick(); kindInput?.focus(); }
  }
  function closeFilters(restore = false) {
    filtersOpen = false;
    if (restore) filterButton?.focus();
  }
  function key(event: KeyboardEvent) {
    if (event.key !== 'Escape' || covered || suspended) return;
    if (expanded) { expanded=false; searchOpen=false; }
    else if (filtersOpen) { event.preventDefault(); closeFilters(true); }
    else if (suggestions) { event.preventDefault(); searchOpen = false; searchInput?.focus(); }
    else if (selected && !covered && !suspended && !event.defaultPrevented) closeInspector();
  }
  function outside(event: PointerEvent) {
    const target = event.target;
    if (!(target instanceof Node)) return;
    if (!filterArea?.contains(target)) filtersOpen = false;
    if (!searchArea?.contains(target)) {searchOpen = false; expanded=false;}
  }
  function leaveSearch(event: FocusEvent) {
    if (!searchArea?.contains(event.relatedTarget as Node | null)) searchOpen = false;
  }
  function leaveFilters(event: FocusEvent) {
    if (!filterArea?.contains(event.relatedTarget as Node | null)) filtersOpen = false;
  }
  function searchKey(event: KeyboardEvent) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      searchOpen = true;
      void tick().then(() => resultsPanel?.querySelector<HTMLButtonElement>('button')?.focus());
    }
  }
  function resetFilters() {
    const reload = archived;
    kind = ''; relation = 'all'; labels = false; archived = false; hideLinks = false;
    if (reload) search();
  }
</script>

<svelte:window onkeydown={key} onpointerdown={outside} />

<section class="knowledge" aria-labelledby={`${uid}-heading`}>
  <header class="graph-header" use:enter>
    <h2 id={`${uid}-heading`}><Icon name="mark" /><span>memona</span></h2>
    <nav aria-label="Dunia Memona">
      <button aria-current="page" title="Reset Ocean View" onclick={reset}>Ocean View</button>
    </nav>
    <form class="toolbar" role="search" aria-label="Cari dan filter graph" onsubmit={event => { event.preventDefault(); search(); }}>
      <div class="search-area" bind:this={searchArea} onfocusout={leaveSearch}>
        <button type="button" class="tool-button search-toggle" aria-label="Cari memori" aria-expanded={expanded} onclick={async()=>{expanded=!expanded;await tick();if(expanded)searchInput?.focus();}}><Icon name="search" /><span>{query || 'Cari memori'}</span></button>
        {#if expanded}<div class="search-field" use:enter>
          <label class="sr-only" for={`${uid}-search`}>Cari judul catatan</label>
          <input id={`${uid}-search`} type="search" bind:this={searchInput!} bind:value={query} maxlength="2000" autocomplete="off" placeholder="Cari catatan…" aria-describedby={`${uid}-search-hint`} aria-controls={suggestions ? `${uid}-results` : undefined} oninput={() => { searchOpen = true; filtersOpen = false; }} onfocus={() => { searchOpen = true; filtersOpen = false; }} onkeydown={searchKey} />
          <button type="submit" class="tool-button search-submit" aria-label="Cari di server" title="Cari di server (Enter)" disabled={loading}><Icon name="search" /></button>
        </div>
        <span class="sr-only" id={`${uid}-search-hint`}>Tekan Enter untuk mencari di server. Gunakan Tab atau panah bawah untuk membuka hasil judul catatan yang sudah dimuat.</span>
        {#if suggestions}
          <div class="search-results popover" id={`${uid}-results`} bind:this={resultsPanel} role="region" aria-label="Hasil judul catatan yang dimuat">
            <p class="popover-caption" role="status">{matches.length ? `${matches.length === 20 ? 'Maks. ' : ''}${matches.length} catatan yang dimuat` : 'Tidak ada judul yang cocok'}</p>
            <div class="result-items">
              {#each matches as node (node.id)}
                <button type="button" class="search-result" onclick={() => open(node.id)}>
                  <strong>{node.title}</strong>
                  <span>{kindLabels[node.kind] || node.kind} <span aria-hidden="true">·</span> {node.project}{node.archived ? ' · Arsip' : ''}</span>
                </button>
              {/each}
            </div>
            <p class="search-hint">Enter di kolom pencarian untuk mencari di server.</p>
          </div>
        {/if}
        {/if}
      </div>
      <div class="filter-area" bind:this={filterArea} onfocusout={leaveFilters}>
        <button type="button" class="tool-button filter-toggle" class:active={filterCount > 0} bind:this={filterButton} aria-label={`Pengaturan visual${filterCount ? `, ${filterCount} aktif` : ''}`} title="Pengaturan visual" aria-expanded={filtersOpen} aria-controls={`${uid}-filters`} onclick={toggleFilters}>
          <Icon name="filter" />{#if filterCount}<span class="filter-dot" aria-hidden="true"></span>{/if}
        </button>
        {#if filtersOpen}
          <div class="filter-popover popover" use:enter id={`${uid}-filters`} role="group" aria-labelledby={`${uid}-filter-heading`}>
            <div class="popover-top"><h3 id={`${uid}-filter-heading`}>Pengaturan</h3><button type="button" class="tool-button" aria-label="Tutup filter" title="Tutup filter" onclick={() => closeFilters(true)}><Icon name="close" /></button></div>

      {#if !scoped}<label class="project-field">
        <span class="sr-only">Proyek</span>
        <select aria-label="Proyek" value={project} onchange={event => { project = event.currentTarget.value; search(); }} disabled={projectLoading}>
          <option value="">Semua proyek</option>
          {#each projects as p}<option value={p}>{p}</option>{/each}
        </select>
      </label>{/if}
            <label class="filter-field">Jenis catatan<select bind:this={kindInput} bind:value={kind}><option value="">Semua jenis</option>{#each Object.entries(kindLabels) as [value, label]}<option {value}>{label}</option>{/each}</select></label>
            <label class="filter-field">Hubungan<select bind:value={relation}><option value="all">Semua hubungan</option><option value="related_to">Terkait ke</option><option value="supersedes">Menggantikan</option></select></label>
            <label class="check pilihan"><input type="checkbox" class="cek" bind:checked={labels}> <span>Selalu tampilkan label</span></label>
            <label class="check pilihan"><input type="checkbox" class="cek" bind:checked={hideLinks}> <span>Sembunyikan garis relasi</span></label>
            {#if !scoped}<label class="check pilihan"><input type="checkbox" class="cek" checked={archived} onchange={event => { archived = event.currentTarget.checked; search(); }}> <span>Sertakan arsip</span></label>{/if}
            <button type="button" class="reset-filters" disabled={!filterCount} onclick={resetFilters}>Reset filter</button>
          </div>
        {/if}
      </div>
      {@render menu()}
    </form>
  </header>

  <p class="counts" aria-live="polite"><strong>{layout.nodes.length}</strong> memori <span aria-hidden="true">·</span> <strong>{layout.edges.length}</strong> relasi</p>

  <div class="graph-controls" role="group" aria-label="Kontrol graph">
    <button type="button" class="tool-button" aria-label={paused ? 'Lanjutkan graph' : 'Jeda graph'} title={paused ? 'Lanjutkan graph' : 'Jeda graph'} aria-pressed={paused} disabled={loading} onclick={() => paused = !paused}><Icon name={paused ? 'play' : 'pause'} /></button>
    <button type="button" class="tool-button refresh-button" aria-label="Muat ulang data Ocean View" title="Muat ulang data" disabled={loading} onclick={onrefresh}><Icon name="refresh" /><span class="control-text">Muat ulang</span></button>
    <span class="control-divider" aria-hidden="true"></span>
    <button type="button" class="tool-button" aria-label="Perkecil" title="Perkecil" disabled={loading} onclick={() => canvas?.zoom(.8)}><Icon name="zoom-out" /></button>
    <button type="button" class="tool-button" aria-label="Perbesar" title="Perbesar" disabled={loading} onclick={() => canvas?.zoom(1.25)}><Icon name="zoom-in" /></button>
    <button type="button" class="tool-button" aria-label="Reset tampilan graph" title="Reset tampilan graph" disabled={loading} onclick={reset}><Icon name="fit" /></button>
  </div>

  <div class="graph-frame" aria-busy={loading}>
    <div class="canvas-wrap">
      {#if layout.nodes.length}<HudScene bind:this={canvas} data={filtered} selected={selected?.id ?? ''} {labels} {paused} {hideLinks} inactive={suspended||covered} onselect={open} />{/if}
      <div class="map-title"><strong>Peta pengetahuan</strong>{#if data.truncated}<span>Maks. 500 node · Persempit pencarian untuk hasil lainnya</span>{/if}</div>
      {#if !layout.nodes.length && !loading}<p class="empty" role="status">Belum ada memori yang cocok.</p>{/if}
      {#if loading}<div class="loading-state" role="status">Memuat peta…</div>{/if}
    </div>
    {#if selected}
      <aside class="inspector" bind:this={inspector} tabindex="-1" aria-label="Detail memori">
        <div class="inspector-head"><span>Detail memori</span><button type="button" class="tool-button" aria-label="Tutup detail memori" onclick={closeInspector}><Icon name="close" /></button></div>
        <h3>{selected.title}</h3>
        <p class="meta">{selected.project} · {kindLabels[selected.kind] || selected.kind} · Revisi {selected.revision}<br>{oceanSpeciesInfo[oceanSpecies(selected)].name}{selected.is_project_summary?' · Ringkasan proyek':''}</p>
        {#if onpreview}<div class="excerpt"><h4>Cuplikan Markdown</h4>
          {#if previewState==='loading'}<p role="status">Memuat catatan…</p>
          {:else if previewState==='error'}<p role="status">Cuplikan tidak dapat dimuat.</p><button type="button" onclick={()=>retry++}>Coba lagi</button>
          {:else}<p>{preview || 'Tidak ada isi untuk ditampilkan.'}{preview.length===420?'…':''}</p>{/if}
        </div>{/if}
        <button type="button" class="open-note" onclick={()=>onopen(selected!.id)}>Buka catatan</button>
        <h4>Memori terkait</h4>
        {#if peers.length}<ul>{#each peers as peer (peer.id)}<li><button type="button" onclick={()=>open(peer.id)}>{peer.title}</button></li>{/each}</ul>
        {:else}<p class="meta">Tidak ada relasi pada peta ini.</p>{/if}
      </aside>
    {/if}
  </div>
</section>

<style>
  .knowledge { display:flex; flex-direction:column; gap:12px; width:100%; height:100%; min-width:0; min-height:0; color:var(--ink); }
  .graph-header { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:12px 24px; flex-shrink:0; }

  h2 { margin:0; font-size:1.05rem; font-weight:650; line-height:1.5; letter-spacing:-.025em; }
  .counts { position:absolute;z-index:1;bottom:calc(34px + env(safe-area-inset-bottom));left:clamp(16px,3vw,54px);display:flex;align-items:center;gap:5px;margin:0;font-size:.7rem;letter-spacing:.05em;text-transform:uppercase;color:#97c8d1;white-space:nowrap;pointer-events:none; }
  .counts strong { font-weight:600; color:var(--ink); }.counts > span { margin:0 3px; }
  .toolbar { display:flex; align-items:center; gap:8px; flex:1; max-width:600px; min-width:0; }
  .search-area { position:relative; flex:1; min-width:0; }
  .search-field { display:flex; align-items:center; border:1px solid var(--line); border-radius:10px; background:var(--surface); }
  .search-field:focus-within { outline:2px solid var(--accent); outline-offset:2px; }
  .search-field input { min-width:0; width:100%; height:44px; min-height:44px; padding:10px 0 10px 13px; border:0; background:transparent; border-radius:10px; font-size:.78rem; box-shadow:none; }
  .search-field input:focus-visible { outline:none; }
  .tool-button { display:inline-flex; align-items:center; justify-content:center; flex:0 0 44px; width:44px; height:44px; min-height:44px; padding:0; border:1px solid transparent; border-radius:8px; background:transparent; color:var(--ink); box-shadow:none; }
  .tool-button :global(.icon) { width:18px; height:18px; }
  .tool-button:hover:not(:disabled), .search-result:hover, .reset-filters:hover:not(:disabled) { background:color-mix(in srgb, var(--accent) 9%, var(--surface)); }
  button:focus-visible, select:focus-visible, .check:has(input:focus-visible) { outline:2px solid var(--accent); outline-offset:2px; }
  .project-field { flex:0 1 172px; min-width:0; }
  .project-field select { width:100%; height:46px; border-color:var(--line); font-size:.75rem; text-overflow:ellipsis; }
  .filter-area { position:relative; flex-shrink:0; }
  .filter-toggle { position:relative; width:46px; height:46px; background:var(--surface); border-color:var(--line); }
  .filter-toggle.active { color:var(--accent); border-color:var(--accent); }
  .filter-dot { position:absolute; top:8px; right:8px; width:5px; height:5px; border-radius:50%; background:var(--accent); }
  .popover { position:absolute; top:calc(100% + 8px); z-index:10; border:1px solid var(--line); border-radius:12px; background:var(--surface); box-shadow:0 12px 36px color-mix(in srgb, var(--ink) 13%, transparent); }
  .search-results { left:0; width:max(100%, 300px); max-width:calc(100vw - 40px); overflow:hidden; }
  .popover-caption { margin:0; padding:12px 14px 8px; color:var(--muted); font-size:.68rem; }
  .result-items { max-height:min(340px, 48dvh); overflow-y:auto; overscroll-behavior:contain; padding:3px 6px; }
  .search-result { display:flex; align-items:flex-start; justify-content:center; flex-direction:column; gap:4px; width:100%; min-height:54px; text-align:left; padding:9px 8px; border:0; border-radius:6px; background:transparent; }
  .search-result:focus-visible { outline-offset:-2px; }
  .search-result strong { font-size:.77rem; font-weight:550; line-height:1.45; overflow-wrap:anywhere; }
  .search-result span { color:var(--muted); font-size:.65rem; font-weight:400; line-height:1.45; overflow-wrap:anywhere; }
  .search-hint { margin:0; padding:10px 14px; border-top:1px solid var(--line); color:var(--muted); font-size:.65rem; line-height:1.5; }
  .filter-popover { right:0; width:280px; max-width:calc(100vw - 40px); max-height:calc(100dvh - 170px); overflow-y:auto; overscroll-behavior:contain; padding:8px 14px 10px; }
  .popover-top { display:flex; align-items:center; justify-content:space-between; gap:10px; margin-bottom:8px; }
  .popover-top h3 { margin:0; font-size:.8rem; font-weight:600; }.popover-top .tool-button { margin-right:-6px; }
  .filter-field { display:grid; gap:7px; margin-bottom:14px; color:var(--muted); font-size:.72rem; }
  .filter-field select { font-size:.77rem; border-color:var(--line); }
  .check { display:flex; align-items:center; gap:9px; min-height:44px; font-size:.75rem; border-radius:4px; }
  .check input { flex-shrink:0; }
  .reset-filters { width:100%; min-height:44px; padding:8px; margin-top:6px; border:1px solid var(--line); background:transparent; font-size:.72rem; font-weight:500; }
  .graph-frame { position:relative; isolation:isolate; flex:1 0 auto; height:calc(100dvh - 160px); min-height:500px; overflow:hidden; border:1px solid var(--line); border-radius:14px; background:var(--surface); }
  .canvas-wrap { position:absolute; inset:0; }
  .empty { position:absolute; inset:0; display:flex; flex-direction:column; justify-content:center; align-items:center; gap:10px; padding:28px; text-align:center; color:var(--muted); }
  .loading-state { position:absolute; z-index:2; top:16px; left:50%; transform:translateX(-50%); display:flex; align-items:center; gap:8px; padding:9px 12px; border:1px solid var(--line); border-radius:8px; color:var(--muted); background:var(--surface); font-size:.72rem; white-space:nowrap; pointer-events:none; }
  .graph-controls { position:absolute; right:max(16px,env(safe-area-inset-right)); bottom:calc(16px + env(safe-area-inset-bottom)); z-index:2; display:flex; align-items:center; gap:8px; padding:6px; border:1px solid var(--line); border-radius:20px; background:color-mix(in srgb,var(--surface) 92%,transparent); box-shadow:0 6px 20px #010a1233; }
  .graph-controls .tool-button { min-width:44px; min-height:44px; border-radius:13px; }
  .graph-controls .refresh-button { display:flex; gap:7px; flex-basis:auto; width:auto; padding-inline:12px; color:var(--accent); background:color-mix(in srgb,var(--accent) 10%,var(--surface)); }
  .control-text { font-size:.72rem; font-weight:650; white-space:nowrap; }
  .graph-controls .tool-button[aria-pressed="true"] { color:var(--accent); background:color-mix(in srgb, var(--accent) 10%, var(--surface)); }
  .control-divider { width:1px; height:18px; margin:0 3px; background:var(--line); }
  @media(max-width:1000px) { .toolbar { max-width:none; flex-basis:100%; }.graph-frame { height:clamp(380px, 65dvh, 820px); min-height:380px; } }
  @media(max-width:520px) {
    .knowledge { gap:10px; }.graph-header { gap:10px; }h2 { font-size:.95rem; }.counts { font-size:.72rem; gap:3px; white-space:normal; }.counts > span { margin:0 1px; }
    .toolbar { gap:8px; flex-wrap:wrap; }.search-area { flex-basis:100%; }.project-field { flex:1; }.project-field select { font-size:.88rem; padding-left:9px; padding-right:22px; }.search-field input { font-size:16px; padding-left:10px; }.search-submit { flex-basis:44px; width:44px; }.filter-toggle { width:44px; }
    .graph-frame { height:clamp(380px, 58dvh, 680px); min-height:380px; border-radius:11px; }
    .control-text { display:none; }.graph-controls .refresh-button { width:44px; padding:0; }
    .search-results { width:min(300px, calc(100vw - 44px)); max-width:100%; }.filter-popover { max-width:calc(100vw - 24px); }.filter-popover { max-height:calc(100dvh - 190px); }
  }
  :global(.admin-shell.ocean-home){display:block!important;padding:0!important;overflow:hidden;height:100dvh}
  :global(.ocean-home main>.admin-topbar),:global(.ocean-home main>.admin-page-heading),:global(.ocean-home main>p:not([role=alert])){display:none!important}
  :global(.ocean-home main.admin-workspace){padding:0!important;margin:0;min-height:0;height:100dvh;background:#03080d}
  :global(.ocean-home main>p[role=alert]){position:fixed;top:74px;left:5%;z-index:50;background:#421c25;color:white;padding:12px}
  .knowledge {position:fixed;inset:0;z-index:40;isolation:isolate;--surface:#0b1821;--ink:#e7f5fa;--muted:#a2bdca;--line:#294756;--accent:#86e5f2;color-scheme:dark;background:#070e16;gap:0}
  .knowledge .graph-header{position:relative;z-index:4;display:grid;grid-template-columns:1fr auto 1fr;gap:8px;padding:calc(10px + env(safe-area-inset-top)) clamp(12px,3vw,38px) 10px;border-bottom:1px solid var(--line);background:#0b1821}
  .graph-header h2{display:flex;align-items:center;gap:9px;color:var(--ink);font-size:1.25rem}.graph-header h2 :global(svg){color:var(--accent);width:26px;height:26px}
  nav button{min-height:44px;background:none;border:0;color:var(--accent);font:600 .8rem monospace;letter-spacing:.12em;text-transform:uppercase;box-shadow:none}
  .graph-header .toolbar{justify-self:end;width:auto;gap:4px;flex-wrap:nowrap}.toolbar .search-area{flex:none;width:44px}.search-toggle span{display:none}
  .knowledge .search-field,.knowledge .search-results{position:absolute;right:0;left:auto;top:54px;width:min(370px,calc(100vw - 132px));max-width:none;color:var(--ink)}.knowledge .search-results{top:106px}
  .knowledge :is(input,select,.search-result,.reset-filters,h3,.check){color:var(--ink);background-color:var(--surface)}
  .project-field{display:flex;margin-bottom:12px}
  .knowledge .graph-frame{display:flex;flex:1 1 0;min-height:0;height:auto;border:0;border-radius:0;margin-bottom:calc(61px + env(safe-area-inset-bottom))}
  .knowledge .canvas-wrap{position:relative;flex:1 1 0;min-width:0;background:#061427 url('../ocean-depths.svg?no-inline') center / 100% 100% no-repeat}
  .map-title{position:absolute;top:20px;left:clamp(14px,3vw,38px);display:grid;gap:6px;pointer-events:none;color:var(--muted);font-size:.75rem}.map-title strong,.inspector-head span{font:600 .75rem monospace;letter-spacing:.13em;text-transform:uppercase;color:var(--accent)}
  .empty{pointer-events:none}
  .inspector{flex:0 0 clamp(260px,27vw,380px);min-width:0;padding:16px 22px 24px;border-left:1px solid var(--line);background:var(--surface);overflow:auto;overflow-wrap:anywhere;color:var(--ink)}
  .inspector:focus-visible{outline:2px solid var(--accent);outline-offset:-2px}.inspector-head{display:flex;align-items:center;justify-content:space-between;gap:8px}
  .inspector h3{font-size:1.36rem;line-height:1.24;margin:12px 0 8px}.inspector h4{font-size:.9rem;margin:16px 0 4px}.meta,.excerpt p{color:var(--muted);font-size:.82rem;line-height:1.55}.excerpt{border-block:1px solid var(--line);margin-top:20px;padding-bottom:8px}.excerpt p{white-space:pre-wrap}
  .inspector ul{list-style:none;padding:0;margin:0}.inspector li button{display:block;text-align:left;color:var(--accent);background:none;border:0;min-height:44px;padding:6px 0;box-shadow:none}.open-note{width:100%;min-height:44px;margin-top:16px;color:var(--ink);background:#122d37;border:1px solid #467987}
  .knowledge .graph-controls{bottom:env(safe-area-inset-bottom);right:clamp(8px,3vw,38px);border:0;background:none;box-shadow:none;gap:2px}.knowledge .counts{bottom:calc(22px + env(safe-area-inset-bottom))}
  @media(min-width:810px){.toolbar .search-area,.toolbar .search-toggle{width:164px}.search-toggle span{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.toolbar .search-toggle{gap:8px;padding-inline:10px;background:var(--surface);border-color:#467987}}
  @media(max-width:650px){.knowledge .graph-header{grid-template-columns:auto 1fr auto;gap:2px;padding-inline:8px}.graph-header h2 span{display:none}nav{text-align:center}.knowledge :is(.search-field,.search-results){right:-88px;width:calc(100vw - 24px)}.filter-popover{right:-44px}.knowledge .graph-frame{flex-direction:column;margin-bottom:calc(82px + env(safe-area-inset-bottom))}.inspector{flex:0 1 auto;max-height:46%;border-left:0;border-top:1px solid var(--line);padding:4px 14px 14px}.inspector h3{font-size:1.14rem}.knowledge .graph-controls{right:50%;transform:translateX(50%)}.knowledge .counts{left:50%;transform:translateX(-50%);bottom:calc(60px + env(safe-area-inset-bottom));white-space:nowrap}.control-text{display:none}.graph-controls .refresh-button{width:44px;padding:0}}
</style>
