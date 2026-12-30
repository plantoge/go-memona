<script lang="ts">
  import {onMount} from 'svelte';
  import type {space} from '../space.js';
  import Icon from './Icon.svelte';
  let {login=false}:{login?:boolean}=$props();
  let host:HTMLDivElement;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let paused=$state(motion.matches);
  let engine=$state.raw<ReturnType<typeof space>>();
  onMount(()=>{
    if(login || motion.matches)return;
    let gone=false;
    function preference(){paused=motion.matches;}
    motion.addEventListener('change',preference);
    void import('../space.js').then(({space})=>{
      if(!gone)engine=space(host,()=>{engine?.destroy();engine=undefined;});
    }).catch(()=>{/* The decorative background is optional. */});
    return ()=>{gone=true;motion.removeEventListener('change',preference);engine?.destroy();};
  });
  $effect(()=>engine?.pause(paused));
</script>
<div class="orbit" class:entrance={login} aria-hidden="true" bind:this={host}></div>
{#if engine}<button class="orbit-toggle" aria-label={paused?'Putar animasi':'Jeda animasi'} onclick={()=>paused=!paused}><Icon name={paused?'play':'pause'}/></button>{/if}
