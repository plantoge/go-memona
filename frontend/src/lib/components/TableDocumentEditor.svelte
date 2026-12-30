<script lang="ts">
  import { tick } from 'svelte';
  import { documentBlocks, replaceTableCell, appendTableRow, appendTableColumn, type MarkdownTable } from '../markdown-tables';
  import { insertMarkdown, type MarkdownAction } from '../markdown-editor';
  import TableCellEditor from './TableCellEditor.svelte';
  let { id, value = $bindable(''), disabled = false, invalid = false, describedby }: {
    id: string; value?: string; disabled?: boolean; invalid?: boolean; describedby?: string;
  } = $props();
  const blocks = $derived(documentBlocks(value));
  let root: HTMLDivElement;
  let activeArea: HTMLTextAreaElement | undefined;
  let activeStart = 0, activeEnd = 0;
  function replace(start: number, end: number, text: string) { value = value.slice(0, start) + text + value.slice(end); }
  function track(event: Event, start: number, end: number) { activeArea = event.currentTarget as HTMLTextAreaElement; activeStart = start; activeEnd = end; }
  async function format(action: MarkdownAction) {
    if (disabled || !activeArea?.isConnected) return;
    const area = activeArea, result = insertMarkdown(area.value, area.selectionStart, area.selectionEnd, action);
    replace(activeStart, activeEnd, result.value); activeEnd = activeStart + result.value.length;
    await tick(); area.focus(); area.setSelectionRange(result.selectionStart, result.selectionEnd);
  }
  async function addRow(table: MarkdownTable, index: number) {
    value = appendTableRow(value, table); await tick();
    root.querySelector<HTMLInputElement>(`[data-table="${index}"] tbody tr:last-child input`)?.focus();
  }
  async function addColumn(table: MarkdownTable, index: number) {
    value = appendTableColumn(value, table); await tick();
    root.querySelector<HTMLInputElement>(`[data-table="${index}"] thead th:last-child input`)?.focus();
  }
</script>

<div class="table-document" {id} bind:this={root!} aria-invalid={invalid ? true : undefined} aria-describedby={describedby}>
  <div class="table-document-tools" role="group" aria-label="Format bagian teks">
    <button type="button" {disabled} aria-label="Sisipkan judul bagian" onclick={() => format('heading')}>H2</button>
    <button type="button" {disabled} onclick={() => format('bold')}>Tebal</button>
    <button type="button" {disabled} onclick={() => format('list')}>Daftar</button>
    <button type="button" {disabled} onclick={() => format('code')}>Blok kode</button>
    <span>Teks Markdown · tabel bisa diedit per sel</span>
  </div>
  {#each blocks as block, index}
    {#if block.type === 'text'}
      <label class="sr-only" for={`${id}-text-${index}`}>Bagian teks {index + 1}</label>
      <textarea id={`${id}-text-${index}`} {disabled} value={value.slice(block.start, block.end)} rows={Math.min(18, Math.max(3, value.slice(block.start, block.end).split('\n').length))} onfocus={event => track(event, block.start, block.end)} onselect={event => track(event, block.start, block.end)} oninput={event => { const text = event.currentTarget.value; replace(block.start, block.end, text); track(event, block.start, block.start + text.length); }} spellcheck="false" aria-describedby={describedby}></textarea>
    {:else}
      <section class="editable-table" data-table={index} aria-label={`Tabel ${index + 1}`}>
        <div class="table-scroll">
          <table>
            <caption class="sr-only">Tabel catatan. Gunakan Tab untuk berpindah sel.</caption>
            <thead><tr>{#each block.table.header.cells as cell, column}<th scope="col" class:center={block.table.align[column] === 'center'} class:right={block.table.align[column] === 'right'}><TableCellEditor {disabled} value={cell.text} label={`Judul kolom ${column + 1}, tabel ${index + 1}`} onfocus={() => activeArea = undefined} onchange={text => value = replaceTableCell(value, block.table, 0, column, text)} /></th>{/each}</tr></thead>
            <tbody>{#each block.table.rows as row, rowIndex}<tr>{#each row.cells as cell, column}<td class:center={block.table.align[column] === 'center'} class:right={block.table.align[column] === 'right'}><TableCellEditor {disabled} value={cell.text} label={`Baris ${rowIndex + 1}, kolom ${column + 1}: ${block.table.header.cells[column].text || 'Tanpa judul'}`} onfocus={() => activeArea = undefined} onchange={text => value = replaceTableCell(value, block.table, rowIndex + 1, column, text)} /></td>{/each}</tr>{/each}</tbody>
          </table>
        </div>
        <div class="table-actions"><button type="button" class="secondary" {disabled} onclick={() => addRow(block.table, index)}>Tambah baris</button><button type="button" class="secondary" {disabled} onclick={() => addColumn(block.table, index)}>Tambah kolom</button></div>
      </section>
    {/if}
  {/each}
  <p class="hint">Tabel disimpan sebagai Markdown. Struktur yang tidak didukung tetap berupa teks agar isi asli tidak berubah.</p>
</div>

<style>
  .table-document { min-width: 0; }
  .table-document-tools { display: flex; flex-wrap: wrap; gap: 4px; align-items: center; padding: 8px 0; border-block: 1px solid var(--line); }
  .table-document-tools button { min-height: 44px; padding: 6px 10px; background: transparent; color: var(--ink); border: 0; }
  .table-document-tools span { color: var(--muted); font-size: .75rem; margin-inline-start: auto; }
  textarea { display: block; width: 100%; min-height: 100px; padding: 16px 4px; resize: vertical; border: 0; background: var(--surface); color: var(--ink); font: inherit; line-height: 1.85; }
  .editable-table { min-width: 0; margin-block: 16px; }
  .table-scroll { max-width: 100%; overflow-x: auto; border: 1px solid var(--input-line); border-radius: 12px; }
  table { width: 100%; border-collapse: collapse; }
  th, td { min-width: 160px; padding: 0; border: 1px solid var(--input-line); text-align: left; }
  th { background: var(--pale); }
  .center { text-align: center; }
  .right { text-align: right; }
  textarea:focus-visible { outline: 2px solid var(--accent-ink, var(--accent)); outline-offset: -2px; }
  .table-actions { display: flex; flex-wrap: wrap; gap: 8px; padding-top: 8px; }
  .table-actions button { min-height: 44px; }
</style>
