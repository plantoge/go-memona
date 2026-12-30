<script lang="ts">
  import type { Category, ChangeCategory } from '../types';
  import { categoryTree } from '../category-tree';
  import Categories from './Categories.svelte';
  import { slidingPill } from '../sliding-pill';
  let { categories, busy, categoryFilter = $bindable(''), onchange, onfilter }: {
    categories: Category[]; busy: boolean; categoryFilter?: string;
    onchange: ChangeCategory;
    onfilter: () => void;
  } = $props();
  let open = $state(false);
  const uid = $props.id();
  const tree = $derived(categoryTree(categories));
  const filters = $derived([{id:'',name:'Semua'}, ...tree.descendants().map(c => ({ id: c.id, name: tree.path(c.id) }))]);
</script>
<div class="category-filter-bar">
  <div class="kind-filters slider" role="group" aria-label="Jenis memori" use:slidingPill>
    {#each filters as c (c.id)}<button type="button" aria-pressed={categoryFilter === c.id} onclick={() => { categoryFilter = c.id; onfilter(); }}>{c.name}</button>{/each}
  </div>
  <button type="button" class="category-add" aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? uid : undefined} disabled={busy} onclick={() => open = true}>+ Tambah jenis</button>
</div>
<Categories {categories} {busy} {onchange} id={uid} bind:open />
