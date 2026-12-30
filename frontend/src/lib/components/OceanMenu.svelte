<script lang="ts">
  import { tick, type Snippet } from 'svelte';
  import Icon from './Icon.svelte';
  let {children}:{children:Snippet}=$props();
  const id=$props.id();
  let expanded=$state(false);
  let container:HTMLDivElement, trigger:HTMLButtonElement;
  async function toggle(){
    expanded=!expanded;
    if(expanded){await tick();container?.querySelector<HTMLElement>('nav button:enabled,nav select:enabled')?.focus();}
  }
  function outside(e:Event){if(expanded&&!container.contains(e.target as Node))expanded=false;}
  function key(e:KeyboardEvent){
    if(expanded&&e.key==='Escape'){expanded=false;trigger.focus();e.preventDefault();}
  }
</script>
<svelte:window onpointerdown={outside} onclick={e=>{if(container.contains(e.target as Node)&&(e.target as Element).closest('nav button'))expanded=false;}} onfocusin={outside} onkeydown={key} />
<div class="ocean-menu" bind:this={container}>
  <button type="button" class="trigger" aria-label="Menu utama" title="Menu utama" aria-controls={id} aria-expanded={expanded} bind:this={trigger} onclick={toggle}><Icon name={expanded?'close':'more'}/></button>
  {#if expanded}
    <nav {id} aria-label="Menu utama">
      {@render children()}
    </nav>
  {/if}
</div>
<style>
  .ocean-menu{position:relative;flex:none;color:inherit}
  .ocean-menu .trigger{display:grid;place-items:center;width:44px;height:44px;padding:0;border:none;color:inherit;background:transparent;border-radius:12px}
  .trigger:hover,.trigger[aria-expanded=true]{background:#71d6e821}
  nav{position:absolute;top:calc(100% + 8px);right:0;z-index:15;display:grid;gap:2px;width:min(320px,calc(100vw - 24px));max-height:calc(100dvh - 92px);overflow:auto;padding:10px;border-radius:20px;background:#10212d;border:1px solid #2a4658;box-shadow:0 14px 44px #0004;color:#e6f1f4;color-scheme:dark}
  .ocean-menu nav :global(button){display:flex;align-items:center;justify-content:flex-start;gap:10px;padding:0 16px;border:0;border-radius:12px;width:100%;min-height:44px;background:transparent;color:inherit;font-size:.94rem;font-weight:600;box-shadow:none}
  .ocean-menu nav :global(button:is(:hover,:focus-visible,[aria-current])){background:#1b3343;color:#effcff}
  nav :global(label){display:grid;gap:6px;padding:8px;color:#bed9df}
  nav :global(select){width:100%;min-width:0;background:#1b3343;color:#effcff}
</style>
