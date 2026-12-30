<script lang="ts">
  import { tick } from 'svelte';
  import { categoryTree } from '../src/lib/category-tree';
  import Icon from '../src/lib/components/Icon.svelte';
  import MemoryModal from '../src/lib/components/MemoryModal.svelte';
  import type { Category } from '../src/lib/types';

  const root = '';
  const hub = 'hub';
  const uid = $props.id();
  let open = $state(true);
  let collapsed = $state<string[]>([]);
  let active = $state<string | null>(null);
  let editing = $state<'create' | 'rename' | 'move' | 'delete' | null>(null);
  let value = $state('');
  let feedback = $state('');
  let dragging = $state<string | null>(null);
  let over = $state<string | null>(null);
  let nextID = 1;
  let categories = $state<Category[]>([
    { id: hub, name: 'Hub' },
    { id: 'work', name: 'Pekerjaan' },
    { id: 'docs', name: 'Dokumentasi', parent_id: 'work' },
    { id: 'guide', name: 'Panduan', parent_id: 'docs' },
    { id: 'setup', name: 'Instalasi', parent_id: 'guide' },
    { id: 'reference', name: 'Referensi', parent_id: 'docs' },
    { id: 'meeting', name: 'Rapat', parent_id: 'work' },
    { id: 'personal', name: 'Pribadi' },
    { id: 'ideas', name: 'Ide', parent_id: 'personal' },
  ]);

  const tree = $derived(categoryTree(categories));
  const current = $derived(active === null ? undefined : tree.byID.get(active));
  const parent = $derived(current?.parent_id ?? root);
  const dirty = $derived((editing === 'rename' && value !== current?.name) ||
    (editing === 'create' && value !== '') || (editing === 'move' && value !== parent));

  function clearEditor() {
    active = null;
    editing = null;
    value = '';
  }

  async function focusActions(id: string) {
    await tick();
    document.getElementById(id === root ? `${uid}-add` : `${uid}-action-${id}`)?.focus();
  }

  async function start(action: NonNullable<typeof editing>, id: string) {
    active = id;
    editing = action;
    const category = tree.byID.get(id);
    value = action === 'rename' ? category?.name ?? '' : action === 'move' ? category?.parent_id ?? root : '';
    await tick();
    document.getElementById(`${uid}-field`)?.focus();
  }

  async function cancel() {
    if (active === null) return;
    const id = active;
    clearEditor();
    await focusActions(id);
  }

  function toggleBranch(id: string) {
    const folded = collapsed.includes(id);
    if (!folded && active !== id && active !== null && tree.ancestors(active).some(c => c.id === id)) active = null;
    collapsed = folded ? collapsed.filter(item => item !== id) : [...collapsed, id];
  }

  function reveal(id: string) {
    const branch = new Set(tree.ancestors(id).map(c => c.id));
    collapsed = collapsed.filter(item => !branch.has(item));
  }

  function validDestination(id: string, target: string) {
    return id !== hub && target !== hub && (target === root || tree.byID.has(target)) &&
      !tree.ancestors(target).some(c => c.id === id);
  }

  async function move(id: string, target: string) {
    const category = tree.byID.get(id);
    if (!category || !validDestination(id, target) || (category.parent_id ?? root) === target) return;
    categories = categories.map(c => c.id === id ? { ...c, parent_id: target } : c);
    reveal(target);
    clearEditor();
    feedback = `“${category.name}” dipindahkan ke ${tree.path(target) || 'tingkat utama'}.`;
    await focusActions(id);
  }

  async function saveName(event: SubmitEvent, id: string) {
    event.preventDefault();
    const name = value.trim();
    if (!name) return;
    if (editing === 'rename') {
      categories = categories.map(c => c.id === id ? { ...c, name } : c);
      feedback = `Nama jenis diubah menjadi “${name}”.`;
    } else {
      categories = [...categories, { id: `contoh-${nextID}`, name, parent_id: id }];
      reveal(id);
      feedback = `“${name}” ditambahkan.`;
      id = `contoh-${nextID++}`;
    }
    clearEditor();
    await focusActions(id);
  }

  async function remove(category: Category) {
    if (category.id === hub || tree.children.has(category.id)) return;
    categories = categories.filter(c => c.id !== category.id);
    clearEditor();
    feedback = `“${category.name}” dihapus.`;
    await focusActions(category.parent_id ?? root);
  }

  function dragStart(event: DragEvent, category: Category) {
    if (editing || !event.dataTransfer) {
      event.preventDefault();
      return;
    }
    clearEditor();
    event.dataTransfer.setData('text/plain', category.name);
    event.dataTransfer.effectAllowed = 'move';
    dragging = category.id;
  }

  function dragOver(event: DragEvent, target: string) {
    over = null;
    if (!dragging || !validDestination(dragging, target) || (tree.byID.get(dragging)?.parent_id ?? root) === target) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
    over = target;
  }

  function dragEnd() {
    dragging = null;
    over = null;
  }

  function drop(event: DragEvent, target: string) {
    if (!dragging) return;
    event.preventDefault();
    const id = dragging;
    dragEnd();
    void move(id, target);
  }

  function pickerEscape(event: KeyboardEvent) {
    if (open && event.key === 'Escape' && CSS.supports('selector(select:open)') &&
      document.getElementById(`${uid}-field`)?.matches('select:open')) event.stopPropagation();
  }

  function closePreview() {
    open = false;
    clearEditor();
    dragEnd();
    feedback = '';
  }

  function alternateTheme() {
    const html = document.documentElement;
    html.dataset.theme = html.dataset.theme === 'dark' ? 'light' : 'dark';
  }
</script>

<svelte:window onkeydowncapture={pickerEscape} />

{#snippet nameForm(id: string, label: string)}
  <form class="inline-editor" onsubmit={event => saveName(event, id)}>
    <label class="field" for={`${uid}-field`}>{label}
      <input id={`${uid}-field`} bind:value required maxlength="100" />
    </label>
    <div class="action-row">
      <button type="button" class="quiet" onclick={cancel}>Batal</button>
      <button type="submit" class="primary" disabled={!value.trim()}>{editing === 'rename' ? 'Simpan nama' : 'Tambah jenis'}</button>
    </div>
  </form>
{/snippet}

{#snippet branch(parentID: string, depth = 0)}
  <ul class:subtree={depth > 0} class:deep={depth > 5}>
    {#each tree.children.get(parentID) ?? [] as category (category.id)}
      {@const id = category.id}
      {@const hasChildren = tree.children.has(id)}
      {@const expanded = !collapsed.includes(id)}
      {@const draggable = id !== hub && editing === null}
      <li>
        <div class="tree-row" role="group" aria-label={category.name} class:active={active === id} class:drop-target={over === id} class:dragging={dragging === id}
          ondragover={event => dragOver(event, id)} ondragleave={event => { if (over === id && !(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) over = null; }} ondrop={event => drop(event, id)}>
          {#if hasChildren}
            <button type="button" class="tree-control twist" class:expanded aria-expanded={expanded} aria-label={`${expanded ? 'Ciutkan' : 'Bentangkan'} ${category.name}`}
              disabled={editing !== null} onclick={() => toggleBranch(id)}><Icon name="chevron-right" /></button>
          {:else}
            <span class="tree-spacer" aria-hidden="true"></span>
          {/if}
          <div class="tree-name" role="presentation" {draggable} ondragstart={event => dragStart(event, category)} ondragend={dragEnd}>
            <Icon name={id === hub ? 'storage' : 'projects'} /><span>{category.name}</span>
            {#if id === hub}<span class="badge neutral">Bawaan</span>{/if}
          </div>
          {#if id !== hub}
            <span class="grip" title={`Geser ${category.name}`} aria-hidden="true" {draggable} ondragstart={event => dragStart(event, category)} ondragend={dragEnd}>
              <svg width="16" height="20" viewBox="0 0 16 20" fill="currentColor"><circle cx="5" cy="5" r="1.15"/><circle cx="11" cy="5" r="1.15"/><circle cx="5" cy="10" r="1.15"/><circle cx="11" cy="10" r="1.15"/><circle cx="5" cy="15" r="1.15"/><circle cx="11" cy="15" r="1.15"/></svg>
            </span>
            <button type="button" class="tree-control row-action" id={`${uid}-action-${id}`} aria-label={`Aksi ${category.name}`}
              aria-expanded={active === id} aria-controls={active === id ? `${uid}-editor-${id}` : undefined} disabled={editing !== null}
              onclick={() => active = active === id ? null : id}><Icon name="more" /></button>
          {/if}
        </div>
        {#if active === id}
          <div class="row-editor" id={`${uid}-editor-${id}`}>
            {#if editing === 'create' || editing === 'rename'}
              {@render nameForm(id, editing === 'create' ? `Nama turunan untuk ${category.name}` : `Nama baru untuk ${category.name}`)}
            {:else if editing === 'move'}
              {@const total = tree.descendants(id).length}
              <form class="inline-editor" onsubmit={event => { event.preventDefault(); void move(id, value); }}>
                <label class="field" for={`${uid}-field`}>Pindahkan ke…
                  <select id={`${uid}-field`} bind:value>
                    <option value={root}>Tingkat utama</option>
                    {#each tree.descendants().filter(c => validDestination(id, c.id)) as target (target.id)}
                      <option value={target.id}>{tree.path(target.id)}</option>
                    {/each}
                  </select>
                </label>
                {#if total}<p class="hint-text">{total} turunan akan ikut dipindah.</p>{/if}
                <div class="action-row"><button type="button" class="quiet" onclick={cancel}>Batal</button><button type="submit" class="primary" disabled={value === parent}>Pindahkan</button></div>
              </form>
            {:else if editing === 'delete'}
              <div class="inline-editor">
                <p class="hint-text">Hapus jenis “{category.name}”? Hanya jenis kosong yang bisa dihapus.</p>
                <div class="action-row"><button id={`${uid}-field`} type="button" class="quiet" onclick={cancel}>Batal</button><button type="button" class="danger" onclick={() => remove(category)}>Ya, hapus jenis</button></div>
              </div>
            {:else}
              <div class="action-row" role="group" aria-label={`Aksi untuk ${category.name}`}>
                <button type="button" class="quiet" onclick={() => start('create', id)}><Icon name="plus" /> Tambah turunan</button>
                <button type="button" class="quiet" onclick={() => start('rename', id)}><Icon name="edit" /> Ubah nama</button>
                <button type="button" class="quiet" onclick={() => start('move', id)}><Icon name="arrow" /> Pindahkan ke…</button>
                <button type="button" class="quiet danger-action" disabled={hasChildren} onclick={() => start('delete', id)}><Icon name="trash" /> Hapus</button>
              </div>
              {#if hasChildren}<p class="hint-text">Pindahkan atau hapus turunannya sebelum menghapus jenis ini.</p>{/if}
            {/if}
          </div>
        {/if}
        {#if hasChildren && expanded}{@render branch(id, depth + 1)}{/if}
      </li>
    {/each}
  </ul>
{/snippet}

<main class="preview-shell">
  <h1>Mockup jenis memori</h1>
  <p>Data contoh. Perubahan di sini tidak disimpan.</p>
  <button type="button" class="secondary" aria-haspopup="dialog" onclick={() => open = true}>Kelola jenis</button>
</main>

{#if open}
  <MemoryModal id={uid} title="Kelola jenis" closeLabel="Tutup kelola jenis" large isDirty={dirty} onclose={closePreview}>
    {#snippet children(close)}
      <div class="inline-manager">
        <header class="tree-heading">
          <div><h3 id={`${uid}-structure`}>Struktur jenis</h3><p class="hint-text">Buka <strong>⋯</strong> di setiap baris untuk mengelola jenis.<span class="drag-hint">{' '}Geser baris untuk memindahkan cabang.</span></p></div>
          <button type="button" class="primary" id={`${uid}-add`} disabled={editing !== null} onclick={() => start('create', root)}><Icon name="plus" /> Jenis utama</button>
        </header>
        <section class="hierarchy" aria-labelledby={`${uid}-structure`}>
          {#if active === root}
            <div class="row-editor root-editor">{@render nameForm(root, 'Nama jenis utama')}</div>
          {/if}
          {#if dragging && tree.byID.get(dragging)?.parent_id}
            <div class="root-target" role="group" class:drop-target={over === root} ondragover={event => dragOver(event, root)}
              ondragleave={() => { if (over === root) over = null; }} ondrop={event => drop(event, root)}>Lepas di sini untuk memindahkan ke tingkat utama</div>
          {/if}
          {@render branch(root)}
        </section>
        <footer class="preview-footer">
          <p class="hint-text" role="status">{feedback || 'Pratinjau · perubahan tidak disimpan'}</p>
          <div class="action-row"><button type="button" class="quiet theme" onclick={alternateTheme}>Ganti tema</button><button type="button" class="quiet" onclick={close}>Selesai</button></div>
        </footer>
      </div>
    {/snippet}
  </MemoryModal>
{/if}

<style>
  .preview-shell { margin: 0 auto; max-width: 64rem; }
  :global(.memory-modal:has(.inline-manager) .memory-modal-header) { border-bottom: 0; }
  :global(.memory-modal:has(.inline-manager) .memory-modal-header button) { border-radius: 50%; }
  .inline-manager { height: 100%; max-width: 68rem; margin-inline: auto; padding: 8px 24px 20px; display: grid; grid-template-rows: auto minmax(0, 1fr) auto; gap: 16px; }
  .tree-heading, .preview-footer { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px; }
  .tree-heading > div { min-width: 0; flex: 1 1 16rem; }
  .tree-heading h3 { margin: 0 0 4px; font-size: 1.125rem; }
  .hint-text { margin: 0; color: var(--muted); text-wrap: pretty; font-size: .875rem; overflow-wrap: anywhere; }
  .hierarchy { min-width: 0; overflow-y: auto; overscroll-behavior: contain; scroll-padding-block: 12px; scrollbar-color: var(--input-line) transparent; scrollbar-width: thin; background: color-mix(in srgb, var(--surface-2) 50%, var(--surface)); border-radius: 18px; padding: 12px; }
  ul { list-style: none; padding: 0; margin: 0; }
  .subtree { margin-inline-start: 16px; padding-inline-start: 8px; border-inline-start: 1px solid var(--input-line); }
  .subtree.deep { margin-inline-start: 0; padding-inline-start: 0; }
  .tree-row { display: flex; align-items: center; min-height: 44px; border-radius: 12px; transition: background-color var(--dur-2) var(--ease-out); }
  .tree-row:hover, .active { background: var(--primary-soft); }
  .tree-name { flex: 1; min-width: 0; display: flex; gap: 8px; align-items: center; padding-block: 8px; overflow-wrap: anywhere; }
  .tree-name > :global(.icon) { color: var(--muted); flex: none; }
  .tree-name .badge { flex: none; }
  .active .tree-name { color: var(--accent-ink); font-weight: 750; }
  .tree-control, .tree-spacer { flex: 0 0 44px; }
  .tree-control { width: 44px; height: 44px; padding: 0; border: 0; border-radius: 50%; background: transparent; }
  .tree-control:hover:not(:disabled), .row-action[aria-expanded='true'] { background: var(--surface); }
  .tree-row :global(.icon), .action-row :global(.icon) { width: 18px; height: 18px; }
  .twist :global(.icon) { transition: rotate var(--dur-2) var(--ease-out); }
  .twist.expanded :global(.icon) { rotate: 90deg; }
  .grip { align-self: stretch; display: grid; place-items: center; flex: 0 0 36px; color: var(--muted); }
  [draggable='true'] { cursor: grab; }
  [draggable='true']:active { cursor: grabbing; }
  .dragging { opacity: .65; }
  .drop-target { background: var(--primary-soft); outline: 2px solid var(--accent-ink); outline-offset: -2px; }
  .root-target { border: 1px dashed var(--input-line); border-radius: 12px; margin-bottom: 8px; padding: 12px; color: var(--muted); font-size: .875rem; }
  .row-editor { background: var(--surface-2); border-radius: 14px; padding: 8px 12px; margin: 4px 0 8px 44px; }
  .root-editor { margin: 0 0 8px; }
  .action-row { display: flex; flex-wrap: wrap; gap: 4px 8px; }
  .quiet { background: var(--surface); border-radius: 999px; padding: 8px 12px; min-height: 44px; font-size: .875rem; }
  .quiet:hover:not(:disabled) { background: var(--primary-soft); }
  .danger-action { color: var(--danger); }
  .row-editor .action-row + .hint-text { margin-top: 4px; }
  .inline-editor { display: grid; gap: 8px; max-width: 42rem; }
  .field { display: grid; gap: 4px; min-width: 0; }
  .field :is(input, select) { width: 100%; min-width: 0; border-radius: 14px; }
  select { cursor: pointer; text-overflow: ellipsis; }
  @supports (appearance: base-select) {
    select, select::picker(select) { appearance: base-select; }
    select::picker(select) { background: var(--surface); color: var(--ink); border: 1px solid var(--line); border-radius: 14px; padding: 4px; max-width: min(36rem, 90vw); }
    select option { padding: 8px 12px; border-radius: 10px; overflow-wrap: anywhere; }
    select option:hover, select option:checked { background: var(--primary-soft); }
  }
  .preview-footer { align-self: end; }
  .preview-footer button { background: var(--surface-2); }
  @media (max-width: 640px) {
    .inline-manager { padding: 8px 12px 16px; }
    .hierarchy { padding: 6px; }
    .subtree { margin-inline-start: 6px; padding-inline-start: 4px; }
    .row-editor { margin-inline-start: 8px; }
    .root-editor { margin-inline-start: 0; }
  }
  @media (pointer: coarse), (max-width: 420px) { .grip, .drag-hint { display: none; } }
  @media (prefers-reduced-motion: reduce) { .tree-row, .twist :global(.icon) { transition: none; } }
</style>
