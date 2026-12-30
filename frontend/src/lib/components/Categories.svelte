<script lang="ts">
  import { tick, untrack } from 'svelte';
  import { categoryTree } from '../category-tree';
  import type { Category, CategoryAction, ChangeCategory } from '../types';
  import Icon from './Icon.svelte';
  import MemoryModal from './MemoryModal.svelte';

  let { categories, busy, onchange, open = $bindable(false), id }: {
    categories: Category[]; busy: boolean; onchange: ChangeCategory; open?: boolean; id?: string;
  } = $props();

  const uid = $props.id();
  const root = '';
  const hub = 'hub';
  let active = $state<string | null>(null);
  let editing = $state<CategoryAction | null>(null);
  let value = $state('');
  let dragging = $state(false);
  let feedback = $state('');
  let failure = $state('');
  let pending = $state(false);
  let treeLoadFailed = $state(false);
  let editor = $state<HTMLDivElement>();
  let parking = $state<HTMLDivElement>();
  let widget = $state.raw<{ refresh: (snapshot: typeof tree) => void; sync: () => void; reveal: (ids: string[]) => void }>();

  const locked = $derived(busy || pending);
  const tree = $derived(categoryTree(categories));
  const current = $derived(active === null ? undefined : tree.byID.get(active));
  const parent = $derived(current?.parent_id ?? root);
  const dirty = $derived((editing === 'create' && value !== '') ||
    (editing === 'rename' && value !== current?.name) || (editing === 'move' && value !== parent));

  $effect(() => {
    const snapshot = tree;
    const initialized = widget;
    untrack(() => initialized?.refresh(snapshot));
  });

  $effect(() => widget?.sync());

  function validDestination(id: string, target: string) {
    return id !== hub && target !== hub && (target === root || tree.byID.has(target)) &&
      !tree.ancestors(target).some(category => category.id === id);
  }

  function clearEditor() {
    active = null;
    editing = null;
    value = '';
    failure = '';
  }

  async function focusActions(id: string) {
    await tick();
    widget?.reveal(tree.ancestors(id).slice(0, -1).map(category => category.id));
    (document.getElementById(`${uid}-action-${id}`) ?? document.getElementById(`${uid}-action-${root}`))?.focus();
  }

  async function start(action: CategoryAction, id: string) {
    failure = '';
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

  async function focusError() {
    await tick();
    document.getElementById(`${uid}-error`)?.focus();
  }

  async function change(action: CategoryAction, id: string, value = '', parentID?: string) {
    if (locked) return false;
    pending = true;
    feedback = '';
    failure = '';
    try {
      if (await onchange(action, id, value, parentID)) return true;
    } catch { /* keep the current inputs available for retry */ }
    finally { pending = false; }
    failure = {
      create: 'Jenis belum ditambahkan. Periksa nama atau coba lagi.',
      rename: 'Nama belum disimpan. Periksa nama atau coba lagi.',
      move: 'Jenis belum dipindahkan. Periksa tujuan atau coba lagi.',
      delete: 'Jenis belum dihapus. Pastikan tidak ada turunan, catatan, atau arsip di dalamnya.',
    }[action];
    return false;
  }

  async function move(id: string, target: string) {
    const category = tree.byID.get(id);
    if (locked || !category || !validDestination(id, target) || (category.parent_id ?? root) === target) return;
    // Show the same inline form during a drop so a failed move can be retried.
    active = id;
    editing = 'move';
    value = target;
    if (!await change('move', id, '', target)) {
      await focusError();
      return;
    }
    clearEditor();
    feedback = `“${category.name}” dipindahkan ke ${tree.path(target) || 'tingkat utama'}.`;
    await focusActions(id);
  }

  function handleEscape(event: KeyboardEvent) {
    if (!open || event.key !== 'Escape') return;
    if (dragging) {
      event.preventDefault();
      event.stopPropagation();
    } else if (CSS.supports('selector(select:open)') && document.getElementById(`${uid}-field`)?.matches('select:open')) {
      event.stopPropagation();
    }
  }

  async function saveName(event: SubmitEvent, source: string) {
    event.preventDefault();
    const name = value.trim();
    const action = editing;
    if (locked || !name || (action !== 'create' && action !== 'rename')) return;
    const id = action === 'rename' ? source : `jenis-${Array.from(crypto.getRandomValues(new Uint8Array(8)), n => n.toString(16).padStart(2, '0')).join('')}`;
    if (!await change(action, id, name, action === 'create' ? source : undefined)) {
      await focusError();
      return;
    }
    clearEditor();
    feedback = action === 'rename' ? 'Nama jenis disimpan.' : `“${name}” ditambahkan.`;
    await focusActions(id);
  }

  async function remove(category: Category) {
    if (locked || category.id === hub || tree.children.has(category.id)) return;
    if (!await change('delete', category.id)) {
      await focusError();
      return;
    }
    clearEditor();
    feedback = `“${category.name}” dihapus.`;
    await focusActions(category.parent_id ?? root);
  }

  function reset() {
    open = false;
    clearEditor();
    feedback = '';
  }

  function initTree(element: HTMLDivElement) {
    let disposed = false;
    let destroy: (() => void) | undefined;
    treeLoadFailed = false;
    void import('../category-jstree').then(({ mountCategoryTree }) => {
      if (disposed || !editor || !parking) return;
      const mounted = mountCategoryTree(element, editor, parking, {
        uid,
        initialTree: tree,
        active: () => active,
        disabled: () => locked || editing !== null,
        onaction: id => active = active === id ? null : id,
        oncollapse: id => {
          if (active !== null && active !== id && tree.ancestors(active).some(category => category.id === id)) clearEditor();
        },
        canMove: (id, target) => validDestination(id, target) && (tree.byID.get(id)?.parent_id ?? root) !== target,
        onmove: move,
        ondrag: value => {
          dragging = value;
          if (value) clearEditor();
        },
      });
      destroy = mounted.destroy;
      widget = mounted;
    }).catch(() => { if (!disposed) treeLoadFailed = true; });
    return { destroy() {
      disposed = true;
      destroy?.();
      widget = undefined;
      dragging = false;
    } };
  }
</script>

<svelte:window onkeydowncapture={handleEscape} />

{#snippet errorMessage()}
  {#if failure}<p class="error" id={`${uid}-error`} role="alert" tabindex="-1">{failure}</p>{/if}
{/snippet}

{#snippet nameForm(source: string, label: string)}
  <form class="inline-editor" onsubmit={event => saveName(event, source)}>
    <label class="field" for={`${uid}-field`}>{label}
      <input id={`${uid}-field`} bind:value oninput={() => failure = ''} disabled={locked} required maxlength="100" />
    </label>
    {@render errorMessage()}
    <div class="action-row">
      <button type="button" class="quiet" disabled={locked} onclick={cancel}>Batal</button>
      <button type="submit" class="primary" disabled={locked || !value.trim()}>{editing === 'rename' ? 'Simpan nama' : 'Tambah jenis'}</button>
    </div>
  </form>
{/snippet}

{#snippet rowEditor(category: Category)}
  {@const categoryID = category.id}
  {@const hasChildren = tree.children.has(categoryID)}
  {#if editing === 'create' || editing === 'rename'}
    {@render nameForm(categoryID, editing === 'create' ? `Nama turunan untuk ${category.name}` : `Nama baru untuk ${category.name}`)}
  {:else if editing === 'move'}
    {@const total = tree.descendants(categoryID).length}
    <form class="inline-editor" onsubmit={event => { event.preventDefault(); void move(categoryID, value); }}>
      <label class="field" for={`${uid}-field`}>Pindahkan ke…
        <select id={`${uid}-field`} bind:value onchange={() => failure = ''} disabled={locked}>
          <option value={root}>Tingkat utama</option>
          {#each tree.descendants().filter(target => validDestination(categoryID, target.id)) as target (target.id)}
            <option value={target.id}>{tree.path(target.id)}</option>
          {/each}
        </select>
      </label>
      {#if total}<p class="hint-text">{total} turunan akan ikut dipindah.</p>{/if}
      {@render errorMessage()}
      <div class="action-row">
        <button type="button" class="quiet" disabled={locked} onclick={cancel}>Batal</button>
        <button type="submit" class="primary" disabled={locked || value === parent || !validDestination(categoryID, value)}>Pindahkan</button>
      </div>
    </form>
  {:else if editing === 'delete'}
    <div class="inline-editor">
      <p class="hint-text">Hapus jenis “{category.name}”? Jenis harus kosong, termasuk dari catatan yang diarsipkan.</p>
      {@render errorMessage()}
      <div class="action-row">
        <button id={`${uid}-field`} type="button" class="quiet" disabled={locked} onclick={cancel}>Batal</button>
        <button type="button" class="danger" disabled={locked || hasChildren} onclick={() => remove(category)}>Ya, hapus jenis</button>
      </div>
    </div>
  {:else}
    <div class="action-row" role="group" aria-label={`Aksi untuk ${category.name}`}>
      <button type="button" class="quiet" disabled={locked} onclick={() => start('create', categoryID)}><Icon name="plus" /> Tambah turunan</button>
      <button type="button" class="quiet" disabled={locked} onclick={() => start('rename', categoryID)}><Icon name="edit" /> Ubah nama</button>
      <button type="button" class="quiet" disabled={locked} onclick={() => start('move', categoryID)}><Icon name="arrow" /> Pindahkan ke…</button>
      <button type="button" class="quiet danger-action" disabled={locked || hasChildren} onclick={() => start('delete', categoryID)}><Icon name="trash" /> Hapus</button>
    </div>
    {#if hasChildren}<p class="hint-text">Pindahkan atau hapus turunannya sebelum menghapus jenis ini.</p>{/if}
  {/if}
{/snippet}

{#if open}<MemoryModal id={id || uid} title="Kelola jenis" closeLabel="Tutup kelola jenis" large busy={locked} isDirty={dirty} onclose={reset}>
  {#snippet children(close)}
    <div class="category-manager">
      <svg class="tree-symbols" aria-hidden="true" focusable="false">
        <symbol id={`${uid}-symbol-folder`} viewBox="0 0 24 24"><path d="M3 7V5a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" /></symbol>
        <symbol id={`${uid}-symbol-hub`} viewBox="0 0 24 24"><ellipse cx="12" cy="6" rx="7.5" ry="3" /><path d="M4.5 6v12c0 1.6 3.4 3 7.5 3s7.5-1.4 7.5-3V6m-15 6c0 1.6 3.4 3 7.5 3s7.5-1.4 7.5-3" /></symbol>
        <symbol id={`${uid}-symbol-more`} viewBox="0 0 24 24"><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></symbol>
      </svg>
      <header class="tree-heading">
        <div><h3 id={`${uid}-tree`}>Struktur jenis</h3><p class="hint-text">Buka <strong>⋯</strong> di setiap baris untuk mengelola jenis.<span class="drag-hint">{' '}Geser baris untuk memindahkan cabang.</span></p></div>
        <button type="button" class="primary" id={`${uid}-action-${root}`} disabled={!widget || locked || editing !== null} onclick={() => start('create', root)}><Icon name="plus" /> Jenis utama</button>
      </header>
      <section class="hierarchy" aria-labelledby={`${uid}-tree`}>
        {#if active === root}
          <div class="row-editor root-editor">{@render nameForm(root, 'Nama jenis utama')}</div>
        {/if}
        <div bind:this={parking} hidden>
          <div class="row-editor" id={`${uid}-editor`} bind:this={editor}>
            {#if current}{@render rowEditor(current)}{/if}
          </div>
        </div>
        {#if treeLoadFailed}
          <p class="error" role="alert">Pohon jenis gagal dimuat. Tutup modal ini dan muat ulang halaman.</p>
        {:else if !widget}
          <p class="hint-text" role="status">Memuat struktur jenis…</p>
        {/if}
        <div class="category-tree" aria-labelledby={`${uid}-tree`} use:initTree></div>
      </section>
      <footer class="modal-footer">
        <p class="hint-text" role="status">{pending ? 'Menyimpan perubahan…' : feedback}</p>
        <button type="button" class="quiet" disabled={locked} onclick={close}>Selesai</button>
      </footer>
    </div>
  {/snippet}
</MemoryModal>{/if}

<style>
  :global(.memory-modal:has(.category-manager) .memory-modal-header) { border-bottom: 0; }
  :global(.memory-modal:has(.category-manager) .memory-modal-header button) { border-radius: 50%; }
  .category-manager { height: 100%; max-width: 68rem; margin-inline: auto; padding: 8px 24px 20px; display: grid; grid-template-rows: auto minmax(0, 1fr) auto; gap: 16px; animation: reveal var(--dur-3) var(--ease-out) both; }
  .tree-heading, .modal-footer { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px; }
  .tree-heading > div { min-width: 0; flex: 1 1 16rem; }
  .tree-heading h3 { margin: 0 0 4px; font-size: 1.125rem; }
  .hint-text, .error { margin: 0; font-size: .875rem; overflow-wrap: anywhere; text-wrap: pretty; }
  .hint-text { color: var(--muted); }
  .hierarchy { min-width: 0; overflow-y: auto; overscroll-behavior: contain; scroll-padding-block: 12px; scrollbar-color: var(--input-line) transparent; scrollbar-width: thin; background: color-mix(in srgb, var(--surface-2) 50%, var(--surface)); border-radius: 18px; padding: 12px; }
  .tree-symbols { position: absolute; width: 0; height: 0; }
  .category-tree { --indent: 24px; }
  .category-tree :global(.jstree-children) { list-style: none; margin: 0; padding: 0; }
  .category-tree :global(.jstree-node > .jstree-children) { grid-column: 1 / -1; margin-inline-start: calc(var(--indent) - 8px); padding-inline-start: 7px; border-inline-start: 1px solid var(--input-line); }
  .category-tree :global(.jstree-node .jstree-node .jstree-node .jstree-node .jstree-node .jstree-node > .jstree-children) { margin-inline-start: 0; padding-inline-start: 0; border: 0; }
  .category-tree :global(.jstree-node) { display: grid; grid-template-columns: 44px minmax(0, 1fr) 44px; align-items: start; }
  .category-tree :global(.jstree-closed > .jstree-children), .category-tree :global(.jstree-hidden) { display: none; }
  .category-tree :global(.jstree-ocl) { display: grid; place-items: center; height: 44px; cursor: pointer; }
  .category-tree :global(.jstree-ocl::before) { content: ''; width: 7px; height: 7px; border-block-start: 2px solid var(--muted); border-inline-end: 2px solid var(--muted); rotate: 45deg; transition: rotate var(--dur-2) var(--ease-out); }
  .category-tree :global(.jstree-open > .jstree-ocl::before) { rotate: 135deg; }
  .category-tree :global(.jstree-leaf > .jstree-ocl) { visibility: hidden; }
  .category-tree :global(.jstree-anchor) { min-height: 44px; min-width: 0; display: flex; align-items: center; gap: 8px; padding: 8px; border-radius: 12px; color: var(--ink); text-decoration: none; overflow-wrap: anywhere; }
  .category-tree :global(.jstree-anchor:hover), .category-tree :global(.editing-row > .category-label) { background: var(--primary-soft); }
  .category-tree :global(.editing-row > .category-label) { color: var(--accent-ink); font-weight: 750; }
  .category-tree :global(.jstree-dnd-parent > .category-label) { outline: 2px solid var(--accent-ink); outline-offset: -2px; }
  .category-tree :global(.jstree-anchor:focus-visible) { outline: 2px solid var(--ring); outline-offset: -2px; }
  .category-tree :global(.category-label svg), .category-tree :global(.row-action svg) { width: 18px; height: 18px; flex: none; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
  .category-tree :global(.category-label svg) { color: var(--muted); }
  .category-tree :global(.category-label .badge) { flex: none; }
  .category-tree :global(.row-action) { width: 44px; height: 44px; padding: 0; border: 0; border-radius: 50%; background: transparent; }
  .category-tree :global(.row-action:hover:not(:disabled)), .category-tree :global(.row-action[aria-expanded='true']) { background: var(--surface); }
  .category-tree:global(.root-drop)::after { content: 'Lepas di sini untuk memindahkan ke tingkat utama'; display: block; position: sticky; inset-block-end: 0; border: 1px dashed var(--input-line); border-radius: 12px; padding: 8px 12px; background: var(--surface); color: var(--muted); font-size: .875rem; }
  :global(dialog > #vakata-dnd), :global(dialog > #jstree-marker) { position: absolute; pointer-events: none; z-index: 3; }
  :global(dialog > #vakata-dnd #jstree-dnd) { max-width: 18rem; padding: 8px 12px; background: var(--surface); border: 1px solid var(--input-line); border-radius: 12px; color: var(--ink); overflow-wrap: anywhere; }
  :global(dialog > #vakata-dnd .jstree-icon) { display: inline-block; width: 10px; height: 10px; margin-inline-end: 8px; border: 2px solid var(--danger); border-radius: 50%; }
  :global(dialog > #vakata-dnd .jstree-ok) { border: solid var(--accent-ink); border-width: 0 2px 2px 0; border-radius: 0; width: 6px; rotate: 45deg; }
  :global(dialog > #vakata-dnd .jstree-copy) { display: none; }
  :global(dialog > #jstree-marker) { width: 12px; height: 2px; background: var(--accent-ink); }
  .action-row :global(.icon) { width: 18px; height: 18px; }
  .row-editor { grid-column: 1 / -1; background: var(--surface-2); border-radius: 14px; padding: 8px 12px; margin: 4px 0 8px 44px; }
  .root-editor { margin: 0 0 8px; }
  .action-row { display: flex; flex-wrap: wrap; gap: 4px 8px; }
  .quiet { background: var(--surface); border-radius: 999px; padding: 8px 12px; min-height: 44px; font-size: .875rem; }
  .quiet:hover:not(:disabled) { background: var(--primary-soft); }
  .danger-action, .error { color: var(--danger); }
  .row-editor .action-row + .hint-text { margin-top: 4px; }
  .inline-editor { display: grid; gap: 8px; max-width: 42rem; }
  .field { display: grid; gap: 4px; min-width: 0; }
  .field :is(input, select) { width: 100%; min-width: 0; border-radius: 14px; }
  .field :is(input, select):focus { outline: 2px solid var(--ring); outline-offset: 1px; }
  select { cursor: pointer; text-overflow: ellipsis; }
  @supports (appearance: base-select) {
    select, select::picker(select) { appearance: base-select; }
    select::picker(select) { background: var(--surface); color: var(--ink); border: 1px solid var(--line); border-radius: 14px; padding: 4px; max-width: min(36rem, 90vw); }
    select option { padding: 8px 12px; border-radius: 10px; overflow-wrap: anywhere; }
    select option:hover, select option:checked { background: var(--primary-soft); }
  }
  .modal-footer button { background: var(--surface-2); }
  @keyframes reveal { from { opacity: 0; translate: 0 6px; } }
  @media (max-width: 640px) {
    .category-manager { padding: 8px 12px 16px; }
    .hierarchy { padding: 6px; }
    .category-tree { --indent: 12px; }
    .row-editor { margin-inline-start: 8px; }
    .root-editor { margin-inline-start: 0; }
  }
  @media (max-height: 360px) { .category-manager { height: auto; grid-template-rows: auto; } }
  @media (pointer: fine) { .category-tree :global(.jstree-node:not([data-category-id='hub']) > .category-label) { cursor: grab; } }
  @media (pointer: coarse) { .drag-hint { display: none; } }
  @media (prefers-reduced-motion: reduce) { .category-manager { animation: none; } .category-tree :global(.jstree-ocl::before) { transition: none; } }
</style>
