<script lang="ts">
  import type { Category, Note } from '../types';
  import { categoryTree } from '../category-tree';
  let { notes, categories, picked = $bindable<string[]>([]), busy, onmove }: {
    notes: Note[]; categories: Category[]; picked: string[]; busy: boolean;
    onmove: (notes: Note[], category: string) => Promise<void>;
  } = $props();
  let destination = $state('hub');
  const tree = $derived(categoryTree(categories));
  const selected = $derived(notes.filter(n => picked.includes(n.id)));
  const all = $derived(notes.length > 0 && selected.length === notes.length);
  async function move() {
    await onmove(selected, destination);
    picked = [];
  }
</script>

<div class="memory-selection" role="group" aria-label="Pilih dan pindahkan memori">
  <label class="pilihan memory-select-all"><input type="checkbox" class="cek" disabled={busy || !notes.length} checked={all} indeterminate={selected.length > 0 && !all} onchange={event => picked = event.currentTarget.checked ? notes.map(n => n.id) : []}><span>Pilih semua</span></label>
  <span class="memory-selection-count" role="status">{selected.length ? `${selected.length} dipilih` : 'Pilih catatan untuk dipindahkan'}</span>
  {#if selected.length}
    <div class="memory-move-controls">
      <label class="sr-only" for="memory-destination">Jenis tujuan</label>
      <select id="memory-destination" bind:value={destination} disabled={busy}>{#each tree.descendants() as c (c.id)}<option value={c.id}>{tree.path(c.id)}</option>{/each}</select>
      <button type="button" class="primary" disabled={busy} onclick={move}>{busy ? 'Memindahkan…' : 'Pindahkan'}</button>
    </div>
  {/if}
</div>
