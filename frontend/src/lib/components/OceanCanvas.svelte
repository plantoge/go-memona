<script lang="ts">
  import {untrack} from 'svelte';
  import type {GraphData} from '../types';
  import {ocean} from '../ocean';
  let {data,graph,labels,paused,onselect}:{data:GraphData;graph:boolean;labels:boolean;paused:boolean;onselect:(id:string)=>void}=$props();
  let canvas:HTMLCanvasElement,overlay:HTMLCanvasElement;
  let stage=$state.raw<ReturnType<typeof ocean>>(), failed=$state(false);
  $effect(()=>{
    const snapshot=data;
    try{stage=untrack(()=>ocean(canvas,overlay,snapshot,onselect));}
    catch{failed=true;return;}
    const current=stage;
    const lost=()=>{failed=true;current.dispose();};
    canvas.addEventListener('webglcontextlost',lost);
    return ()=>{canvas.removeEventListener('webglcontextlost',lost);current.dispose();};
  });
  $effect(()=>stage?.configure(graph,paused,labels));
  export function reset(){stage?.reset();}
  export function zoom(f:number){stage?.zoom(f);}
</script>
<canvas bind:this={canvas} aria-label="Laut memori. Gulir untuk zoom, seret untuk memutar, klik kanan dan seret untuk menggeser. Cari judul lewat header."></canvas>
<canvas bind:this={overlay} aria-hidden="true"></canvas>
{#if failed && data.nodes.length}
  <select aria-label="WebGL tidak tersedia, pilih memori" onchange={e=>onselect(e.currentTarget.value)}><option value="">Pilih memori…</option>{#each data.nodes as n}<option value={n.id}>{n.title}</option>{/each}</select>
{/if}
<style>
  canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none}
  /* Only add light to the ocean; keep dark pixels transparent to the backdrop. */
  canvas:first-of-type{mix-blend-mode:screen}
  canvas+canvas{pointer-events:none}
  select{position:absolute;top:30%;left:10%;width:80%}
</style>
