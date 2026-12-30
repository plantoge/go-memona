<script lang="ts">
  import { onMount, tick, type Snippet } from 'svelte';
  import Icon from './Icon.svelte';
  let { busy = false, error = '', title = 'Memori baru', closeLabel = 'Tutup editor memori', compact = false, large = false, id, isDirty, onclose, children }: {
    busy?: boolean; error?: string; onclose: () => void; children: Snippet<[() => void]>;
    title?: string; closeLabel?: string; compact?: boolean; large?: boolean; id?: string; isDirty?: boolean;
  } = $props();
  const uid = $props.id();
  let dialog: HTMLDialogElement;
  let changed = $state(false);
  let closing = $state(false);
  function requestClose() {
    if (busy) return;
    const dirty = isDirty ?? changed;
    if (dirty) { closing = true; dialog.scrollTop = 0; dialog.querySelector('.memory-modal-body')?.scrollTo(0, 0); void tick().then(() => dialog.querySelector<HTMLButtonElement>('.close-warning button')?.focus()); return; }
    dialog.close();
  }
  onMount(() => {
    const previous = document.activeElement;
    const cancel = (event: Event) => { event.preventDefault(); requestClose(); };
    const keydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); requestClose(); }
    };
    // Native cancel does not bubble: handle it directly before the default close.
    dialog.addEventListener('cancel', cancel);
    // Saving can disable the focused control, moving focus to the document body.
    // Capture Escape there too so it cannot bypass the busy/dirty close guard.
    document.addEventListener('keydown', keydown, true);
    const closed = () => onclose();
    dialog.addEventListener('close', closed);
    dialog.showModal();
    return () => {
      dialog.removeEventListener('cancel', cancel);
      document.removeEventListener('keydown', keydown, true);
      dialog.removeEventListener('close', closed);
      dialog.close();
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  });
</script>

<dialog class="memory-modal" class:compact class:large id={id} bind:this={dialog!} aria-labelledby={`${uid}-title`} aria-busy={busy} oninput={() => changed = true}>
  <header class="memory-modal-header"><h2 id={`${uid}-title`}>{title}</h2><button type="button" class="secondary" aria-label={closeLabel} disabled={busy} onclick={requestClose}><Icon name="close" /></button></header>
  <div class="memory-modal-body">
    {#if closing}<section class="close-warning" role="alert" aria-label="Konfirmasi tutup editor"><h3>Perubahan belum disimpan</h3><p>Tetap menulis, atau tutup dan buang isian ini?</p><div class="actions"><button type="button" class="primary" disabled={busy} onclick={() => closing = false}>Lanjut menulis</button><button type="button" class="secondary" disabled={busy} onclick={() => dialog.close()}>Buang dan tutup</button></div></section>{/if}
    {#if error}<p class="inline-error" role="alert">{error}</p>{/if}
    {@render children(requestClose)}
  </div>
</dialog>

<style>
  dialog.memory-modal { width: min(52rem, calc(100% - 24px)); max-width: none; max-height: calc(100dvh - 24px); padding: 0; border-radius: 20px; overflow-y: auto; overscroll-behavior: contain; }
  dialog.memory-modal.compact { width: min(36rem, calc(100% - 24px)); }
  dialog.memory-modal.large { width: min(76rem, calc(100% - 32px)); height: calc(100dvh - 32px); overflow: hidden; }
  dialog.memory-modal.large[open] { display: grid; grid-template-rows: auto minmax(0, 1fr); }
  .large .memory-modal-body { padding: 0; overflow-y: auto; overscroll-behavior: contain; }
  .large .close-warning { position: relative; margin: 16px; }
  .large .inline-error { margin: 16px; }
  .memory-modal-header { position: sticky; top: 0; z-index: 2; display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 16px 24px; background: var(--surface); border-bottom: 1px solid var(--line); }
  h2 { margin: 0; font-size: 1.25rem; }
  .memory-modal-header button { display: grid; place-items: center; width: 44px; min-height: 44px; padding: 0; flex: none; }
  .memory-modal-body { padding: 20px 24px 24px; }
  .close-warning { position: sticky; top: 0; z-index: 1; padding: 16px; margin-bottom: 16px; border: 1px solid var(--input-line); border-radius: 14px; background: var(--surface); }
  .close-warning h3 { margin: 0; }
  .close-warning .actions { flex-wrap: wrap; }
  .memory-modal-body :global(.note-editor h3) { margin: 0; font-size: 1rem; }
  @media (max-width: 600px) { .memory-modal-header { padding: 12px 16px; } .memory-modal-body { padding: 16px; } }
  @media (max-width: 600px) { dialog.memory-modal.large { width: 100%; height: 100dvh; max-height: 100dvh; border-radius: 0; margin: 0; } .large .memory-modal-body { padding: 0; } }
</style>
