<script lang="ts">
  import {onMount, type Snippet} from 'svelte';
  import Icon from './Icon.svelte';
  let {title,busy,onclose,children}:{title:string;busy:boolean;onclose:()=>void;children:Snippet}=$props();
  let dialog:HTMLDialogElement;
  onMount(()=>{
    const trigger=document.querySelector<HTMLButtonElement>('.ocean-menu .trigger');
    const current=dialog;
    current.showModal();
    return ()=>{current.close();trigger?.focus({preventScroll:true});};
  });
</script>

<dialog class="ocean-dialog" aria-label={title} bind:this={dialog} oncancel={event=>{event.preventDefault();if(!busy)onclose();}}>
  <div class="bar">
    <strong>{title}</strong>
    <button type="button" aria-label="Tutup dan kembali ke Ocean View" disabled={busy} onclick={onclose}><Icon name="close"/></button>
  </div>
  <div class="body">{@render children()}</div>
</dialog>

<style>
  dialog.ocean-dialog{width:min(80rem,calc(100vw - 32px));max-width:none;max-height:92dvh;margin:auto;padding:0;border-radius:20px;overflow:hidden;color:var(--ink);background:var(--surface)}
  dialog.ocean-dialog[open]{display:flex;flex-direction:column}
  .ocean-dialog::backdrop{background:#010f1cb5}
  .bar{display:flex;align-items:center;justify-content:space-between;padding:8px 16px 8px 24px;border-bottom:1px solid var(--line);flex:none}
  .bar button{display:grid;place-items:center;width:44px;height:44px;padding:0;background:transparent;color:inherit;border:0}
  .body{overflow:auto;overscroll-behavior:contain;padding:0 clamp(12px,2vw,28px) 24px;min-height:0}
  .body :global(.admin-topbar){position:static;justify-content:flex-end}
  .body :global(.admin-page-heading h1){display:none}
  @media(max-width:680px){dialog.ocean-dialog{width:calc(100vw - 12px);max-height:calc(100dvh - 16px);border-radius:14px}.bar{padding:4px 10px 4px 16px}}
</style>
