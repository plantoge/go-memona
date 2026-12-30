<script lang="ts">
  import { tick } from 'svelte';
  import { insertMarkdown, type MarkdownAction } from '../markdown-editor';
  import TableDocumentEditor from './TableDocumentEditor.svelte';
  let { id, value = $bindable(''), disabled = false, invalid = false, describedby = undefined, documentMode = false }: {
    id: string; value?: string; disabled?: boolean; invalid?: boolean; describedby?: string; documentMode?: boolean;
  } = $props();
  let area = $state<HTMLTextAreaElement>();
  let expanded = $state(false), wrap = $state(true);
  let sourceMode = $state(false);
  const lines = $derived(value.split('\n').length);
  async function format(action: MarkdownAction) {
    if (disabled || !area) return;
    const result = insertMarkdown(value, area.selectionStart, area.selectionEnd, action);
    value = result.value;
    await tick(); area.focus(); area.setSelectionRange(result.selectionStart, result.selectionEnd);
  }
</script>

<div class="markdown-editor" class:expanded class:document-mode={documentMode}>
  {#if documentMode}<div class="editor-mode" role="group" aria-label="Mode editor"><button type="button" aria-pressed={!sourceMode} onclick={() => sourceMode = false}>Dokumen</button><button type="button" aria-pressed={sourceMode} onclick={() => sourceMode = true}>Sumber Markdown</button></div>{/if}
  {#if documentMode && !sourceMode}
    <TableDocumentEditor {id} bind:value {disabled} {invalid} {describedby} />
  {:else}
  <div class="markdown-editor-tools" role="group" aria-label="Format Markdown">
    <button type="button" {disabled} aria-label="Sisipkan judul bagian" title="Judul bagian" onclick={() => format('heading')}>H2</button>
    <button type="button" {disabled} title="Teks tebal" onclick={() => format('bold')}><strong>Tebal</strong></button>
    <button type="button" {disabled} onclick={() => format('list')}>Daftar</button>
    <button type="button" {disabled} onclick={() => format('code')}>Blok kode</button>
    <span class="editor-tools-spacer"></span>
    <button type="button" aria-pressed={wrap} onclick={() => wrap = !wrap}>Bungkus baris</button>
    {#if !documentMode}<button type="button" aria-pressed={expanded} onclick={() => expanded = !expanded}>{expanded ? 'Perkecil' : 'Perluas'}</button>{/if}
  </div>
  <textarea {id} bind:this={area!} bind:value {disabled} class:nowrap={!wrap} rows="18" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label={documentMode ? 'Isi catatan Markdown' : undefined} aria-invalid={invalid ? true : undefined} aria-describedby={describedby} placeholder={'# Judul bagian\n\nTulis isi lengkap di sini. Markdown didukung.'}></textarea>
  <div class="markdown-editor-status"><span>Markdown · teks asli</span><span>{lines.toLocaleString('id-ID')} baris</span></div>
  {/if}
</div>

<style>
  .markdown-editor { min-width: 0; overflow: hidden; border-radius: 16px; background: var(--surface); border: 1px solid var(--line); }
  .markdown-editor:focus-within { box-shadow: 0 0 0 2px var(--accent-ink, var(--accent)); }
  .markdown-editor-tools { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; padding: 8px; background: var(--pale, var(--surface)); }
  .markdown-editor-tools button { min-height: 36px; padding: 6px 10px; background: transparent; border: 0; border-radius: 10px; color: var(--ink); font-size: .8125rem; }
  .markdown-editor-tools button:hover:not(:disabled), .markdown-editor-tools button[aria-pressed="true"] { background: var(--surface-2, var(--pale)); color: var(--accent-ink, var(--accent)); }
  .editor-tools-spacer { flex: 1; }
  textarea { display: block; width: 100%; margin: 0; min-height: 320px; padding: 20px; border: 0; border-radius: 0; box-shadow: none !important; background: var(--surface); color: var(--ink); font: .875rem/1.75 ui-monospace, SFMono-Regular, Consolas, monospace; tab-size: 2; resize: vertical; white-space: pre-wrap; overflow-wrap: break-word; }
  textarea:focus { outline: none; }
  textarea.nowrap { white-space: pre; overflow-wrap: normal; overflow-x: auto; }
  .expanded textarea { min-height: 65dvh; }
  .markdown-editor-status { display: flex; justify-content: space-between; gap: 12px; padding: 8px 16px; font-size: .75rem; color: var(--muted); }
  .document-mode { border: 0; border-radius: 0; }
  .document-mode:focus-within { box-shadow: none; }
  .document-mode .markdown-editor-tools { background: transparent; border-block: 1px solid var(--line); padding-inline: 0; }
  .document-mode textarea { min-height: 52dvh; padding: 24px 4px; font-family: inherit; font-size: 1rem; line-height: 1.85; border-radius: 4px; }
  .document-mode textarea:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
  .document-mode .markdown-editor-status { padding-inline: 4px; }
  .editor-mode { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; }
  .editor-mode button { min-height: 44px; background: transparent; color: var(--muted); border: 1px solid var(--line); }
  .editor-mode button[aria-pressed="true"] { background: var(--pale); color: var(--ink); border-color: var(--accent-ink, var(--accent)); }
  @media (max-width: 600px) { textarea { font-size: 1rem; padding: 14px; } .markdown-editor-tools button { min-height: 44px; } }
  @media (forced-colors: active) { textarea:focus { outline: 2px solid Highlight; outline-offset: -2px; } }
</style>
