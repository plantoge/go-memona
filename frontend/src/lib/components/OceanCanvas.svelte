<script lang="ts">
  import {untrack} from 'svelte';
  import type {GraphData} from '../types';
  import {lightOcean} from '../ocean-lite';
  let {data,three=$bindable(false),liquid=false,graph,labels,paused,covered,onselect}:{data:GraphData;three:boolean;liquid?:boolean;graph:boolean;labels:boolean;paused:boolean;covered:boolean;onselect:(id:string)=>void}=$props();
  let canvas:HTMLCanvasElement,overlay:HTMLCanvasElement;
  let stage=$state.raw<ReturnType<typeof lightOcean>>(), failed=$state(false), pendingFocus=$state('');
  $effect(()=>{
    const snapshot=data,useGPU=three,useLiquid=liquid;
    let current:ReturnType<typeof lightOcean>|undefined,disposed=false;
    const lost=()=>{if(!disposed)three=false;};
    const init=async()=>{
      try{
        const gpu=useGPU?(useLiquid?(await import('../living')).living:(await import('../ocean')).ocean):null;
        if(disposed)return;
        current=gpu?gpu(canvas,overlay,snapshot,onselect,lost):lightOcean(canvas,overlay,snapshot,onselect);
        stage=current;
      }catch{if(!disposed){if(useGPU)lost();else failed=true;}}
    };
    failed=false;
    canvas.addEventListener('webglcontextlost',lost);
    untrack(()=>void init());
    return ()=>{disposed=true;canvas.removeEventListener('webglcontextlost',lost);current?.dispose();stage=undefined;};
  });
  $effect(()=>stage?.configure(graph,paused||covered,labels,covered));
  $effect(()=>{
    if(stage && pendingFocus && stage.focus(pendingFocus)) pendingFocus='';
  });
  export function reset(){stage?.reset();}
  export function zoom(f:number){stage?.zoom(f);}
  export function focus(id:string){
    pendingFocus=id;
    if(stage?.focus(id)) pendingFocus='';
  }
</script>
<canvas class:gpu={three} bind:this={canvas} aria-label={three?'Terumbu pengetahuan 3D, berisi particle memori yang dikelompokkan per proyek. Seret untuk memutar. Gunakan dua jari untuk zoom dan geser.':'Terumbu pengetahuan, berisi particle memori yang dikelompokkan per proyek. Geser dengan satu jari, cubit atau gulir untuk zoom. Cari judul lewat header.'}></canvas>
<canvas bind:this={overlay} aria-hidden="true"></canvas>
{#if failed && data.nodes.length}
  <select aria-label="Kanvas tidak tersedia, pilih memori" onchange={e=>onselect(e.currentTarget.value)}><option value="">Pilih memori…</option>{#each data.nodes as n}<option value={n.id}>{n.title}</option>{/each}</select>
{/if}
<style>
  canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none}
  canvas.gpu+canvas{pointer-events:none}
  select{position:absolute;top:30%;left:10%;width:80%}
</style>
