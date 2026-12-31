<script lang="ts">
  import { knowledgeLayout, knowledgeEdge } from '../knowledge-graph';
  import type { GraphData } from '../types';
  import { onMount, untrack } from 'svelte';
  import { oceanSpecies, oceanSpeciesInfo } from '../ocean-species';
  let {data, selected, paused, inactive, labels, hideLinks, onselect}: {data:GraphData;selected:string;paused:boolean;inactive:boolean;labels:boolean;hideLinks:boolean;onselect:(id:string)=>void}=$props();
  let canvas:HTMLCanvasElement;
  let scene=$state.raw<ReturnType<typeof import('../hud-three').hudThree>>();
  let failed=$state(false), scale=$state(1);
  let center=$state({x:600,y:400});
  const layout=$derived(knowledgeLayout(data));
  const nodes=$derived(new Map(layout.nodes.map(n=>[n.id,n])));
  const uid=$props.id();
  onMount(()=>{
    let disposed=false;
    function fallback(){if(!disposed)failed=true;}
    canvas.addEventListener('webglcontextlost',fallback);
    void import('../hud-three').then(({hudThree})=>{
      if(!disposed)scene=hudThree(canvas,onselect,fallback);
    }).catch(fallback);
    return ()=>{disposed=true;canvas.removeEventListener('webglcontextlost',fallback);scene?.dispose();};
  });
  $effect(()=>{const current=scene,graph=layout; if(!failed)untrack(()=>{current?.load(graph);current?.focus(selected);});});
  $effect(()=>{const id=selected;scene?.focus(id);if(id&&nodes.has(id))center=nodes.get(id)!;});
  $effect(()=>{scene?.labels(labels);});
  $effect(()=>{scene?.setCurrentMode(hideLinks);});
  $effect(()=>{scene?.pause(paused);scene?.suspend(inactive||failed);});
  export function reset(){scale=1;center={x:600,y:400};scene?.reset();}
  export function zoom(f:number){scale=Math.min(4,Math.max(.5,scale*f));scene?.zoom(f);}
</script>
<canvas bind:this={canvas} tabindex="0" onkeydown={e=>scene?.key(e)} hidden={failed} aria-label="Partikel memori 3D. Seret untuk memutar 360 derajat, atau gunakan tombol panah. Gulir atau cubit untuk zoom. Gunakan Cari memori untuk memilih dengan keyboard."></canvas>
{#if failed}
  <svg width="100%" height="100%" viewBox={`${center.x-600/scale} ${center.y-400/scale} ${1200/scale} ${800/scale}`} role="group" aria-label="Peta memori 2D">
    <defs>
      <marker id={`${uid}-arrow`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0l10 5-10 5z" fill="#ffc783"/></marker>
      {#each [['plankton','#57eaca'],['selected','#ffc783']] as [name,color]}
        <radialGradient id={`${uid}-${name}`}>
          <stop stop-color="#f4fff8"/><stop offset="27%" stop-color={color}/><stop offset="48%" stop-color={color} stop-opacity=".35"/><stop offset="100%" stop-color={color} stop-opacity="0"/>
        </radialGradient>
      {/each}
    </defs>
    {#if !hideLinks}
      {#each layout.edges as edge}
        <path d={knowledgeEdge(nodes.get(edge.from)!,nodes.get(edge.to)!,edge.type)} fill="none" stroke={edge.type==='supersedes'?'#ffc783':'#65ccdf'} opacity={!selected||edge.from===selected||edge.to===selected?.8:.2} marker-end={edge.type==='supersedes'?`url(#${uid}-arrow)`:undefined}/>
      {/each}
    {/if}
    {#each layout.nodes as n (n.id)}
      {@const species=oceanSpecies(n)}
      {@const active=n.id===selected}
      {@const color=active?'#ffc783':oceanSpeciesInfo[species].color}
      <g transform={`translate(${n.x} ${n.y})`} role="button" tabindex="0" aria-label={`${n.title} · ${oceanSpeciesInfo[species].name}`} aria-pressed={active} onclick={()=>onselect(n.id)} onkeydown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onselect(n.id);}}}>
        <circle r="23" fill="transparent"/>
        <g aria-hidden="true" opacity={n.archived&&!active?.48:1}>
          {#if species==='plankton'}
            <ellipse rx={active?18:13} ry={active?24:18} transform="rotate(24)" fill={`url(#${uid}-${active?'selected':'plankton'})`}/>
          {:else}
            <g transform={active?'scale(.58) translate(-50 -50)':'scale(.46) translate(-50 -50)'}>
              <path d={oceanSpeciesInfo[species].body} fill={color} fill-opacity={species==='jellyfish'?.38:.82} stroke={color} stroke-width="2"/>
              {#if species==='jellyfish'}
                <path d={oceanSpeciesInfo.jellyfish.detail} fill="none" stroke={color} stroke-width="3" stroke-linecap="round"/>
              {:else}
                {#each oceanSpeciesInfo.coral.tips as [x,y]}<circle cx={x} cy={y} r="2.3" fill="#f4fff8"/>{/each}
              {/if}
            </g>
          {/if}
        </g>
        <title>{n.title}</title>
        {#if labels||n.id===selected}<text y="29" text-anchor="middle" fill="#e7f5fa" font-size="15">{n.title.slice(0,40)}</text>{/if}
      </g>
    {/each}
  </svg>
  <span class="fallback">Mode 2D</span>
{/if}
<style>
  canvas,svg{position:absolute;inset:0;width:100%;height:100%}canvas{touch-action:none;cursor:grab}canvas[hidden]{display:none}
  svg g{cursor:pointer}svg g:focus-visible{outline:2px solid #86e5f2}.fallback{position:absolute;bottom:8px;left:12px;color:#a2bdca;font-size:.75rem;pointer-events:none}
</style>
