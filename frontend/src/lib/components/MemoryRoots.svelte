<script lang="ts">
  import {onMount,tick,untrack,type Snippet} from 'svelte';
  import {MediaQuery} from 'svelte/reactivity';
  import {shortDate,statusLabel,type Category,type Note,type ChangeCategory} from '../types';
  import {categoryTree} from '../category-tree';
  import {rootLayout,paintRoots,type Branch} from '../roots.js';
  import type {ThreeRootsScene} from '../three-roots-renderer';
  import Icon from './Icon.svelte';
  import Categories from './Categories.svelte';
  import './memory-roots.css';

  let {notes,categories,selected,loading,busy,scope,onopen,onmore,onmove,onchange,onlist,onadd,download,truncated=false,workspace,projects,project='',onproject}: {
    notes:Note[]; categories:Category[]; selected:Note|null; loading:boolean; busy:boolean; scope:string;
    onopen:(note:Note)=>void; onmore:(note:Note)=>void; onmove:(notes:Note[],category:string)=>Promise<void>;
    onchange:ChangeCategory; onlist:()=>void; onadd:()=>void; download?:(note:Note)=>string;
    truncated?:boolean; workspace?:Snippet; projects?:string[]; project?:string; onproject?:(value:string)=>void;
  }=$props();
  const tones=['#70caff','#bd9dff','#ffbe79','#60dfbd'];
  const tree=$derived(categoryTree(categories));
  const archive=':archive';
  let query=$state(''), filter=$state(''), page=$state(0), manager=$state(false);
  const floatingTree=new MediaQuery('(max-width: 1160px)');
  const floatingInfo=new MediaQuery('(max-width: 940px)');
  let drawer=$state(''), treePinned=$state(true), infoPinned=$state(true);
  const treeOpen=$derived(floatingTree.current ? drawer==='menu' : treePinned);
  const infoOpen=$derived(floatingInfo.current ? drawer==='info' : infoPinned);
  const treeLabel=$derived(treeOpen?'Ciutkan panel kategori':'Buka panel kategori dan pencarian');
  const infoLabel=$derived(infoOpen?'Ciutkan panel inspektur':'Buka panel inspektur');
  let treeButton:HTMLButtonElement, infoButton:HTMLButtonElement;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let playing=$state(!reduced.matches), failed=$state(false);
  let host:HTMLDivElement, search:HTMLInputElement;
  let preview=$state<HTMLElement>(), chosen=$state('');
  let width=$state(0), height=$state(0), scene=$state.raw<ThreeRootsScene>();
  const hits=$derived.by(()=>{
    const q=query.trim().toLocaleLowerCase();
    return !q?notes:notes.filter(n=>[n.title,n.project,n.content,n.source,n.status].some(t=>t?.toLocaleLowerCase().includes(q)));
  });
  const groups=$derived.by(()=>{
    const all=new Map<string,Branch>();
    function group(key:string) {
      let g=all.get(key);
      if(!g){
        const id=all.size;
        g={key,id,archive:key===archive,name:key===archive?'Arsip':tree.path(key)||key,tone:key===archive?'#a5b4c8':tones[id%4],notes:[]};
        all.set(key,g);
      }
      return g;
    }
    for(const n of hits){
      const g=group(n.archived?archive:n.category||'hub');
      g.notes.push({item:n,group:g});
    }
    for(const c of categories) group(c.id);
    const list=[...all.values()].sort((a,b)=>Number(a.archive)-Number(b.archive));
    list.forEach((g,i)=>{if(!g.archive)g.tone=tones[i%4];});
    return list;
  });
  const branches=$derived(groups.filter(g=>!g.archive));
  const pages=$derived(Math.max(1,Math.ceil(branches.length/4)));
  const current=$derived(Math.min(page,pages-1));
  const visible=$derived([...branches.slice(current*4,current*4+4),...groups.filter(g=>g.archive)]);
  const focus=$derived(groups.find(g=>g.key===filter));
  const files=$derived(focus?focus.notes.map(n=>n.item):hits);
  const item=$derived(files.find(n=>n.id===(chosen||selected?.id)) || files[0]);
  const note=$derived(selected && selected.id===item?.id && selected.revision===item.revision ? selected : null);
  const active=$derived(visible.flatMap(g=>g.notes).find(n=>n.item.id===item?.id));
  const layout=$derived(rootLayout(width,height,visible,active,46));
  const links=$derived.by(()=>{
    if(!item)return [];
    const refs=note?.connections || item.connections;
    const ids=new Set([...(note||item).related_to||[],...(note||item).supersedes||[],
      ...[...refs?.referenced_by||[],...refs?.superseded_by||[],...refs?.related_to||[],...refs?.supersedes||[]].map(r=>r.id)]);
    return notes.filter(n=>ids.has(n.id)||n.related_to?.includes(item.id)||n.supersedes?.includes(item.id));
  });
  function reveal(n:Note){
    const index=branches.findIndex(g=>g.key===(n.category||'hub'));
    if(!n.archived && index>=0)page=Math.floor(index/4);
  }
  function choose(n:Note,link=false){
    if(busy || loading)return;
    if(link){query='';filter='';}
    if(!files.includes(n))filter='';
    chosen=n.id;reveal(n);drawer=floatingInfo.current?'info':'';onopen(n);
    tick().then(()=>{if(!reduced.matches)preview?.animate({opacity:[.45,1]},200);});
  }
  function toggle(g:Branch){
    filter=filter===g.key?'':g.key;
    if(!g.archive)page=Math.floor(branches.indexOf(g)/4);
    drawer='';
  }
  function openTree(){
    if(floatingTree.current)drawer='menu';
    else treePinned=true;
    tick().then(()=>search.focus());
  }
  function closeDrawer(){
    if(drawer==='menu')treeButton.focus();
    if(drawer==='info')infoButton.focus();
    drawer='';
  }
  function nextPage(){
    filter='';
    page=(current+1)%pages;
    chosen=branches[page*4]?.notes[0]?.item.id||'';
  }
  function keys(e:KeyboardEvent){
    if(document.querySelector('dialog[open]')||e.ctrlKey||e.metaKey||e.altKey)return;
    if(e.key==='Escape')closeDrawer();
    if(e.key==='/' && !(e.target instanceof HTMLInputElement)){
      e.preventDefault();openTree();
    }
  }
  onMount(()=>{
    let disposed=false;
    function motion(){playing=!reduced.matches;}
    reduced.addEventListener('change',motion);
    void import('../three-roots-renderer').then(({createThreeRoots})=>{
      if(!disposed)scene=createThreeRoots(host,fallback);
    }).catch(()=>{if(!disposed)fallback();});
    return ()=>{disposed=true;reduced.removeEventListener('change',motion);scene?.destroy();};
  });
  function fallback(){
    scene?.destroy();scene=undefined;failed=true;
  }
  $effect(()=>{
    if(!width || !height || !files.length)return;
    if(failed)host.replaceChildren(paintRoots(layout,focus,active,true).canvas);
    else if(scene){try{scene.show(layout,focus,active);}catch{fallback();}}
  });
  $effect(()=>scene?.pause(!playing || !files.length || !width || !height));
  $effect(()=>{
    const id=selected?.id;
    if(id)untrack(()=>{
      if(!selected)return;
      chosen=id;
      if(!files.some(n=>n.id===id)){query='';filter='';}
      reveal(selected);
      if(preview)preview.scrollTop=0;
    });
  });
</script>

<svelte:window onkeydown={keys}/>
<div class="roots-view">
  <div class="roots-bar">
    <button class="panel-toggle" bind:this={treeButton} aria-label={treeLabel} title={treeLabel} aria-expanded={treeOpen} aria-controls="root-tree"
      onclick={()=>{if(floatingTree.current)treeOpen?closeDrawer():openTree();else treePinned=!treePinned;}}><Icon name="panel"/></button>
    <h1>Ruang memori</h1>
    {#if workspace}{@render workspace()}{:else if projects}
      <select aria-label="Proyek" value={project} disabled={busy} onchange={e=>{filter='';query='';page=0;onproject?.(e.currentTarget.value);}}><option value="">Semua proyek</option>{#each projects as p}<option>{p}</option>{/each}</select>
    {/if}
    {#if pages>1}
      <button class="page-switch" aria-label={`Halaman kategori berikutnya (${current+1} dari ${pages})`} title="Halaman kategori berikutnya" onclick={nextPage}>{current+1}/{pages}<Icon name="chevron-right"/></button>
    {/if}
    <button class="list-button" aria-label="Daftar" title="Daftar" disabled={busy} onclick={onlist}><Icon name="notes"/><span>Daftar</span></button>
    <button class="add" disabled={busy} aria-label="Memori baru" onclick={onadd}><Icon name="plus"/><span>Memori baru</span></button>
    <button class="panel-toggle info-toggle" bind:this={infoButton} aria-label={infoLabel} title={infoLabel} aria-expanded={infoOpen} aria-controls="root-info"
      onclick={()=>{if(floatingInfo.current)drawer=infoOpen?'':'info';else infoPinned=!infoPinned;}}><Icon name="panel"/></button>
  </div>
  <div class="roots-grid">
    <aside id="root-tree" aria-label="Kategori dan pencarian" class="root-panel root-tree" hidden={!treeOpen} class:floating={floatingTree.current}>
      <div class="root-line"><strong>Kategori</strong><button disabled={busy} onclick={()=>manager=true}>Kelola</button>{#if floatingTree.current}<button aria-label="Tutup kategori" onclick={closeDrawer}><Icon name="close"/></button>{/if}</div>
      <div class="root-search"><Icon name="search"/><input type="search" bind:this={search} aria-keyshortcuts="/" aria-label="Cari judul, proyek, atau cuplikan" placeholder="Cari memori…" bind:value={query} oninput={()=>{filter='';page=0;}}/>{#if !query}<kbd>/</kbd>{/if}</div>
      <div class="root-groups">
        {#each groups as g (g.key)}<button style:--tone={g.tone} aria-pressed={focus===g} onclick={()=>toggle(g)}><i></i><span title={g.name}>{g.name}</span><small>{g.notes.length}</small></button>{/each}
      </div>
      <div class="root-line"><strong>{files.length} memori</strong>{#if focus||query}<button onclick={()=>{filter='';query='';page=0;}}>Reset</button>{/if}</div>
      <div class="root-files">
        {#each files as n (n.id)}<button disabled={busy||loading} title={n.project+' · '+n.title} aria-current={item===n} onclick={()=>choose(n)}><Icon name="notes"/><span>{n.title}</span></button>{/each}
        {#if notes.length===500}<p>500 hasil dimuat. Pencarian di sini mencakup data yang dimuat.</p>{/if}
      </div>
    </aside>
    <div class="root-center">
      <div class="root-map" bind:clientWidth={width} bind:clientHeight={height}>
        <div class="fibers" bind:this={host} aria-hidden="true" hidden={!files.length}></div>
        <div class="session" title={scope}><i></i><span>{scope}</span></div>
        {#if !hits.length || !files.length}
          <div class="root-empty">{loading?'Memuat…':!notes.length?'Belum ada memori.': 'Tidak ada hasil.'}
            {#if filter||query}<button onclick={()=>{filter='';query='';}}>Reset</button>{:else if !notes.length}<button disabled={busy} onclick={onadd}>+ Memori baru</button>{/if}
          </div>
        {:else}
          {#each layout.branches as b}
            <button class="point caption" style:--tone={b.group.tone} style:left={`${b.title.x}px`} style:top={`${b.title.y}px`} aria-pressed={focus===b.group} title={b.group.name} onclick={()=>toggle(b.group)}><span>{b.group.name}</span><small>{b.group.notes.length} memori</small></button>
            <button class="point hub" aria-label={`Fokus ${b.group.name}`} style:left={`${b.hub.x}px`} style:top={`${b.hub.y}px`} onclick={()=>toggle(b.group)}></button>
          {/each}
          {#each [...layout.branches.flatMap(b=>b.leaves),...layout.shoots,...layout.roots] as dot (dot.note.item.id)}
            {@const n=dot.note.item}
            <button class="point dot" disabled={busy||loading} class:left={dot.sign===-1} class:right={dot.sign===1} style:--tone={dot.note.group.tone} style:left={`${dot.x}px`} style:top={`${dot.y}px`} style:max-width={`${dot.space||26}px`} title={n.title} aria-label={n.title} aria-current={item===n} onclick={()=>choose(n)}>{#if dot.sign}<span>{n.title}</span>{/if}</button>
          {/each}
          {#if visible.at(-1)?.archive}<button class="point archive" style:left={`${layout.archiveTitle.x}px`} style:top={`${layout.archiveTitle.y}px`} onclick={()=>toggle(visible[visible.length-1])}>ARSIP</button>{/if}
        {/if}
      </div>
      {#if scene && hits.length && files.length}
        {@const action=playing?'Jeda animasi':'Putar animasi'}
        <button class="animation-toggle" aria-label={action} title={action} onclick={()=>playing=!playing}><Icon name={playing?'pause':'play'}/></button>
      {/if}
    </div>
    <aside id="root-info" aria-label="Inspektur memori" class="root-panel inspector" hidden={!infoOpen} class:floating={floatingInfo.current}>
      <div class="root-line"><strong>Inspektur memori</strong>{#if floatingInfo.current}<button aria-label="Tutup inspektur" onclick={closeDrawer}><Icon name="close"/></button>{/if}</div>
      {#if item}
        {@const shown=note||item}
        <h2>{shown.title}</h2>
        <div class="root-tags"><button onclick={()=>{query=shown.project;filter='';openTree();}}>{shown.project}</button><span>{shown.archived?'Arsip':statusLabel(shown.status)}</span></div>
        <p>Revisi {shown.revision} · {shortDate(shown.updated_at)}</p>
        <pre bind:this={preview!}>{shown.content}</pre>
        {#if !note}<button disabled={busy||loading} onclick={()=>choose(item)}>Muat detail</button>
        {:else if truncated}<p>Hanya bagian awal. Unduh Markdown untuk membaca seluruh isi.</p>{/if}
        <button class="add" disabled={busy||loading} onclick={()=>onmore(shown)}><Icon name="edit"/>{download?'Sunting':'Detail & sunting'}</button>
        {#if download}<a href={download(shown)} download>Unduh Markdown</a>{/if}
        {#if !shown.archived}
          <strong>Kategori</strong>
          <select aria-label="Pindahkan ke kategori" disabled={busy||loading} value={shown.category||'hub'} onchange={async e=>{const target=e.currentTarget.value;e.currentTarget.value=shown.category||'hub';filter='';await onmove([shown],target);}}>{#each categories as c}<option value={c.id}>{tree.path(c.id)}</option>{/each}</select>
        {/if}
        <strong>Relasi & tautan balik</strong>
        {#each links as n}<button disabled={busy||loading} onclick={()=>choose(n,true)}><Icon name="arrow"/><span>{n.title}</span></button>{:else}<p>Belum ada di hasil ini.</p>{/each}
      {:else}<p>Pilih memori untuk melihat detailnya.</p>{/if}
      <strong>Distribusi memori</strong>
      <div class="distribution">{#each groups as g}{#if g.notes.length}<div style:background={g.tone} style:flex-grow={g.notes.length}></div>{/if}{/each}</div>
      {#each groups as g}{#if g.notes.length}<button style:--tone={g.tone} onclick={()=>toggle(g)}><i></i><span>{g.name}</span><small>{Math.round(100*g.notes.length/hits.length)}%</small></button>{/if}{/each}
    </aside>
  </div>
</div>
<Categories {categories} {busy} bind:open={manager} {onchange}/>
