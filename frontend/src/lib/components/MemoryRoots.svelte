<script lang="ts">
  import {onMount,tick,untrack,type Snippet} from 'svelte';
  import {shortDate,statusLabel,type Category,type Note,type ChangeCategory} from '../types';
  import {categoryTree} from '../category-tree';
  import {createRoots,rootLayout,type Branch,type Scene} from '../roots.js';
  import {loadRoots} from '../roots-loader';
  import Icon from './Icon.svelte';
  import Categories from './Categories.svelte';
  import './memory-roots.css';

  let {notes,categories,selected,loading,busy,scope,onopen,onmore,onmove,onchange,onlist,onadd,download,truncated=false,workspace,projects,project='',onproject}: {
    notes:Note[]; categories:Category[]; selected:Note|null; loading:boolean; busy:boolean; scope:string;
    onopen:(note:Note)=>void; onmore:(note:Note)=>void; onmove:(notes:Note[],category:string)=>Promise<void>;
    onchange:ChangeCategory; onlist:()=>void; onadd:()=>void; download?:(note:Note)=>string;
    truncated?:boolean; workspace?:Snippet; projects?:string[]; project?:string; onproject?:(value:string)=>void;
  }=$props();
  const tones=['#53daff','#bc7bff','#ffb44b','#42d5ad'];
  const tree=$derived(categoryTree(categories));
  const archive=':archive';
  let query=$state(''), filter=$state(''), page=$state(0), manager=$state(false);
  let drawer=$state(''), labels=$state(true), trails=$state(true), speed=$state(1);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let playing=$state(!reduced.matches), failed=$state(false);
  let host:HTMLDivElement, search:HTMLInputElement, slider:HTMLInputElement;
  let preview=$state<HTMLElement>(), chosen=$state('');
  let width=$state(0), height=$state(0), scene=$state.raw<Scene>();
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
    chosen=n.id;reveal(n);drawer='info';onopen(n);
    tick().then(()=>{if(preview && !reduced.matches)window.Motion?.animate(preview,{opacity:[.45,1]},{duration:.2});});
  }
  function toggle(g:Branch){
    filter=filter===g.key?'':g.key;
    if(!g.archive)page=Math.floor(branches.indexOf(g)/4);
    drawer='';
  }
  function seek(t:number){if(scene){scene.elapsed=t;scene.refresh();}}
  function keys(e:KeyboardEvent){
    if(document.querySelector('dialog[open]')||e.ctrlKey||e.metaKey||e.altKey)return;
    if(e.key==='Escape')drawer='';
    if(e.key==='/' && !(e.target instanceof HTMLInputElement)){
      e.preventDefault();drawer='menu';tick().then(()=>search.focus());
    }
  }
  onMount(()=>{
    let disposed=false, game:ReturnType<typeof createRoots>|undefined;
    function motion(){playing=!reduced.matches;}
    reduced.addEventListener('change',motion);
    loadRoots().then(()=>{
      if(disposed)return;
      game=createRoots(window.Phaser,host,s=>{if(!disposed)scene=s;},t=>{if(!disposed && slider)slider.value=String(t);});
    }).catch(()=>failed=true);
    return ()=>{disposed=true;reduced.removeEventListener('change',motion);game?.destroy(true);game?.loop.wake();};
  });
  $effect(()=>{
    if(scene && width && height)scene.show(layout,focus,active);
  });
  $effect(()=>{
    if(scene){scene.playing=playing;scene.speed=speed;scene.trails=trails;scene.refresh();}
  });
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
    <button class="tree-toggle" aria-label="Kategori dan pencarian" onclick={()=>drawer=drawer==='menu'?'':'menu'}><Icon name="search"/></button>
    <h1>Memona <span>// Memory Roots</span></h1>
    {#if workspace}{@render workspace()}{:else if projects}
      <select aria-label="Proyek" value={project} disabled={busy} onchange={e=>{filter='';query='';page=0;onproject?.(e.currentTarget.value);}}><option value="">Semua proyek</option>{#each projects as p}<option>{p}</option>{/each}</select>
    {/if}
    <button disabled={busy} onclick={onlist}>Daftar</button>
    <button class="add" disabled={busy} aria-label="Memori baru" onclick={onadd}><Icon name="plus"/><span>Memori baru</span></button>
  </div>
  <div class="roots-grid">
    <aside class="root-panel root-tree" class:opened={drawer==='menu'}>
      <div class="root-line"><strong>Kategori</strong><button disabled={busy} onclick={()=>manager=true}>Kelola</button><button class="tree-toggle" aria-label="Tutup kategori" onclick={()=>drawer=''}>×</button></div>
      <input type="search" bind:this={search} aria-label="Cari judul, proyek, atau cuplikan" placeholder="Cari memori…   /" bind:value={query} oninput={()=>{filter='';page=0;}}/>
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
        <div class="fibers" bind:this={host} aria-hidden="true"></div>
        <button class="session" title="Ulangi animasi" onclick={()=>seek(0)}>Sesi aktif · {scope}</button>
        <button class="info-toggle" aria-label="Inspektur memori" onclick={()=>drawer='info'}><Icon name="panel"/></button>
        {#if !hits.length || !files.length || failed}
          <div class="root-empty">{failed?'Animasi tidak tersedia. Gunakan daftar memori.':loading?'Memuat…':!notes.length?'Belum ada memori.': 'Tidak ada hasil.'}
            {#if filter||query}<button onclick={()=>{filter='';query='';}}>Reset</button>{:else if !notes.length}<button disabled={busy} onclick={onadd}>+ Memori baru</button>{/if}
          </div>
        {:else}
          {#each layout.branches as b}
            <button class="point caption" style:--tone={b.group.tone} style:left={`${b.title.x}px`} style:top={`${b.title.y}px`} aria-pressed={focus===b.group} title={b.group.name} onclick={()=>toggle(b.group)}><span>{b.group.name}</span><small>{b.group.notes.length} memori</small></button>
            <button class="point hub" aria-label={`Fokus ${b.group.name}`} style:left={`${b.hub.x}px`} style:top={`${b.hub.y}px`} onclick={()=>toggle(b.group)}></button>
          {/each}
          {#each [...layout.branches.flatMap(b=>b.leaves),...layout.shoots,...layout.roots] as dot (dot.note.item.id)}
            {@const n=dot.note.item}
            <button class="point dot" disabled={busy||loading} class:left={dot.sign===-1} class:right={dot.sign===1} style:--tone={dot.note.group.tone} style:left={`${dot.x}px`} style:top={`${dot.y}px`} style:max-width={`${dot.space||26}px`} title={n.title} aria-label={n.title} aria-current={item===n} onclick={()=>choose(n)}>{#if labels&&dot.sign}<span>{n.title}</span>{/if}</button>
          {/each}
          {#if visible.at(-1)?.archive}<button class="point archive" style:left={`${layout.archiveTitle.x}px`} style:top={`${layout.archiveTitle.y}px`} onclick={()=>toggle(visible[visible.length-1])}>ARSIP</button>{/if}
        {/if}
      </div>
      <div class="root-dock">
        <button aria-label={playing?'Jeda':'Putar'} onclick={()=>playing=!playing}><Icon name={playing?'pause':'play'}/></button>
        <button aria-label="Ulangi" onclick={()=>seek(0)}><Icon name="refresh"/></button>
        <input aria-label="Posisi animasi" type="range" min="0" max="24" step="0.01" bind:this={slider} oninput={e=>seek(+e.currentTarget.value)}/>
        <select aria-label="Kecepatan" bind:value={speed}>{#each [.5,1,1.5,2] as v}<option value={v}>{v}×</option>{/each}</select>
        <button aria-label="Label memori" aria-pressed={labels} onclick={()=>labels=!labels}>Aa</button>
        <button aria-label="Jejak cahaya" aria-pressed={trails} onclick={()=>trails=!trails}><Icon name="skills"/></button>
        {#if pages>1}<button aria-label="Halaman kategori berikutnya" onclick={()=>{filter='';page=(current+1)%pages;chosen=branches[page*4]?.notes[0]?.item.id||'';}}>{current+1}/{pages} ›</button>{/if}
      </div>
    </div>
    <aside class="root-panel inspector" class:opened={drawer==='info'}>
      <div class="root-line"><strong>Inspektur memori</strong><button class="info-toggle" aria-label="Tutup inspektur" onclick={()=>drawer=''}>×</button></div>
      {#if item}
        {@const shown=note||item}
        <h2>{shown.title}</h2>
        <p>{shown.project} · r{shown.revision} · {shortDate(shown.updated_at)}</p>
        <pre bind:this={preview!}>{shown.content}</pre>
        {#if !note}<button disabled={busy||loading} onclick={()=>choose(item)}>Muat detail</button>
        {:else if truncated}<p>Hanya bagian awal. Unduh Markdown untuk membaca seluruh isi.</p>{/if}
        <div class="root-tags"><button onclick={()=>{query=shown.project;filter='';drawer='menu';}}>{shown.project}</button><span>{shown.archived?'Arsip':statusLabel(shown.status)}</span></div>
        <button class="add" disabled={busy||loading} onclick={()=>onmore(shown)}>{download?'Sunting':'Detail & sunting'}</button>
        {#if download}<a href={download(shown)} download>Unduh Markdown</a>{/if}
        {#if !shown.archived}
          <select aria-label="Pindahkan ke kategori" disabled={busy||loading} value={shown.category||'hub'} onchange={async e=>{const target=e.currentTarget.value;e.currentTarget.value=shown.category||'hub';filter='';await onmove([shown],target);}}>{#each categories as c}<option value={c.id}>{tree.path(c.id)}</option>{/each}</select>
        {/if}
        <strong>Relasi & tautan balik</strong>
        {#each links as n}<button disabled={busy||loading} onclick={()=>choose(n,true)}><Icon name="arrow"/><span>{n.title}</span></button>{:else}<p>Belum ada di hasil ini.</p>{/each}
      {/if}
      <strong>Distribusi memori</strong>
      <div class="distribution">{#each groups as g}{#if g.notes.length}<div style:background={g.tone} style:flex-grow={g.notes.length}></div>{/if}{/each}</div>
      {#each groups as g}{#if g.notes.length}<button style:--tone={g.tone} onclick={()=>toggle(g)}><i></i><span>{g.name}</span><small>{Math.round(100*g.notes.length/hits.length)}%</small></button>{/if}{/each}
    </aside>
  </div>
</div>
<Categories {categories} {busy} bind:open={manager} {onchange}/>
