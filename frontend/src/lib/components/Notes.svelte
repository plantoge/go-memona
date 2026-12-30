<script lang="ts">
  import { onDestroy, type Snippet } from 'svelte';
  import { statusLabel, shortDate, type Note, type Category, type CategoryAction, type ChangeCategory } from '../types';
  import { categoryTree } from '../category-tree';
  import Icon from './Icon.svelte';
  import DatePicker from './DatePicker.svelte';
  import MemorySelection from './MemorySelection.svelte';
  import Categories from './Categories.svelte';
  import { slidingPill } from '../sliding-pill';
  let { notes, categories = [{ id: 'hub', name: 'hub' }], oncategorychange, onmove, projects, loading, projectLoading, skills, reading, selected, busy, preview, reader, onsearch, onopen, onpreview }: {
    oncategorychange?: ChangeCategory;
    categories?: Category[]; onmove?: (notes: Note[], category: string) => Promise<void>;
    notes: Note[]; projects: string[]; loading: boolean; projectLoading: boolean; skills: boolean;
    reading: boolean; selected: string; busy: boolean; preview: boolean; reader: Snippet;
    onsearch: (query: string, project: string, kind: string) => void;
    onopen: (id: string) => void;
    onpreview: (id: string) => void;
  } = $props();
  let query = $state('');
  let project = $state('');
  let kind = $state('');
  let categoriesOpen = $state(false);
  const categoryManagerID = $props.id();
  let archive = $state('all');
  let statusFilter = $state('');
  let author = $state('');
  let after = $state('');
  let before = $state('');
  let hideTesting = $state(false);
  let onlyNeedsReview = $state(false);
  let picked = $state<string[]>([]);
  let visible = $derived(notes.filter(n =>
    (!kind || (n.category || 'hub') === kind) &&
    (archive === 'all' || n.archived === (archive === 'archived')) &&
    (!statusFilter || n.status === statusFilter) && (!author || n.author.toLocaleLowerCase().includes(author.toLocaleLowerCase())) &&
    (!after || n.updated_at.slice(0, 10) >= after) && (!before || n.updated_at.slice(0, 10) <= before) &&
    (!hideTesting || !n.is_testing) && (!onlyNeedsReview || !!n.needs_review)
  ));
  let timer: ReturnType<typeof setTimeout>;
  function search() { clearTimeout(timer); picked = []; onsearch(query.trim(), project, kind); }
  function scheduleSearch() { clearTimeout(timer); timer = setTimeout(search, 300); }
  const tree = $derived(categoryTree(categories));
  const kinds = $derived([{ value: '', label: 'Semua' }, ...tree.descendants().map(c => ({ value: c.id, label: tree.path(c.id) }))]);
  $effect(() => {
    if (preview && !loading && !busy && !selected && visible.length) onpreview(visible[0].id);
  });
  onDestroy(() => clearTimeout(timer));
  async function changeCategory(action: CategoryAction, id: string, name: string, parentID?: string) {
    const ok = await oncategorychange?.(action, id, name, parentID) || false;
    if (ok && action === 'delete' && kind === id) { kind = ''; search(); }
    return ok;
  }
</script>

<div class="collection" class:reading>
  <form class="collection-toolbar" data-reveal="2" role="search" onsubmit={(event) => { event.preventDefault(); search(); }}>
    <div class="collection-search"><label class="sr-only" for="query">Cari memori</label><input id="query" type="search" bind:value={query} oninput={scheduleSearch} placeholder="Cari judul atau isi memori…" autocomplete="off"><button type="submit" aria-label="Cari" title="Cari"><Icon name="search" /></button></div>
    <div class="collection-project"><label class="sr-only" for="project-filter">Proyek</label><Icon name="projects" /><select id="project-filter" bind:value={project} disabled={projectLoading} onchange={search}><option value="">Semua proyek</option>{#each projects as p}<option value={p}>{p}</option>{/each}</select></div>
  </form>
  <div class="collection-tools">
    {#if !skills}<div class="category-filter-bar"><div class="kind-filters slider" role="group" aria-label="Jenis memori" use:slidingPill>
      {#each kinds as item (item.value)}<button type="button" aria-pressed={kind === item.value} onclick={() => { kind = item.value; search(); }}>{item.label}</button>{/each}
    </div>{#if oncategorychange}<button type="button" class="category-add" aria-haspopup="dialog" aria-expanded={categoriesOpen} aria-controls={categoriesOpen ? categoryManagerID : undefined} onclick={() => categoriesOpen = true}>+ Tambah jenis</button>{/if}</div>{/if}
    <details class="collection-filters"><summary><Icon name="filter" /> Filter lanjutan</summary>
    <div class="filters">
      <label>Arsip<select bind:value={archive}><option value="all">Semua</option><option value="active">Nonarsip</option><option value="archived">Diarsipkan</option></select></label>
      <label>Status<select bind:value={statusFilter}><option value="">Semua</option><option value="unverified">Belum diverifikasi</option><option value="verified">Terverifikasi</option><option value="draft">Draft</option><option value="active">Skill aktif</option></select></label>
      <label>Penulis<input bind:value={author} maxlength="200" placeholder="Nama/identitas penulis"></label>
      <DatePicker label="Diperbarui mulai" bind:value={after} />
      <DatePicker label="Sampai" bind:value={before} />
      <label class="pilihan"><input type="checkbox" role="switch" class="sakelar" bind:checked={onlyNeedsReview}> <span>Hanya perlu ditinjau</span></label>
      <label class="pilihan"><input type="checkbox" role="switch" class="sakelar" bind:checked={hideTesting}> <span>Sembunyikan catatan berlabel testing</span></label>
    </div>
    <p class="hint">Filter ini hanya memeriksa maksimal 500 hasil yang dimuat. Label testing eksplisit dari penulis; catatan lama tidak diklasifikasikan otomatis.</p>
    </details>
  </div>
  {#if !skills && oncategorychange}<Categories {categories} {busy} id={categoryManagerID} bind:open={categoriesOpen} onchange={changeCategory} />{/if}
  <div class="collection-columns">
    <section class="collection-results" aria-labelledby="results-heading" aria-busy={loading}>
      <div class="results-heading"><h2 id="results-heading" tabindex="-1">{skills ? 'Daftar skill' : 'Daftar memori'}</h2><span>{loading ? 'Memuat…' : `${visible.length}${visible.length === notes.length ? '' : ` dari ${notes.length}`} hasil${notes.length >= 500 ? ' · maks. 500' : ''}`}</span></div>
      {#if loading}<p class="empty-state">Memuat memori…</p>
      {:else if !visible.length}<p class="empty-state">Belum ada memori yang cocok. Coba kata kunci atau filter lain.</p>
      {:else}
        {#if onmove}<MemorySelection notes={visible} {categories} bind:picked {busy} {onmove} />{/if}
        <ul class="note-rows">
          {#each visible as note (note.id)}
            <li class="memory-list-row" class:memory-picked={picked.includes(note.id)}>{#if onmove}<label class="pilihan memory-row-check"><input class="cek" type="checkbox" value={note.id} bind:group={picked} disabled={busy} /><span class="sr-only">Pilih {note.title}</span></label>{/if}<button class="note-row" id={`row-${note.id}`} type="button" aria-labelledby={`title-${note.id}`} aria-describedby={`meta-${note.id} tags-${note.id}`} aria-current={selected === note.id ? 'true' : undefined} disabled={busy} onclick={() => onopen(note.id)}>
              <strong id={`title-${note.id}`}>{note.title || 'Tanpa judul'}</strong><span class="row-arrow"><Icon name="arrow" /></span>
              <span class="row-excerpt">{note.content.slice(0, 180)}</span>
              <span id={`meta-${note.id}`} class="row-meta"><span>{note.project}</span><b>{tree.path(note.category || 'hub') || note.category || 'hub'}</b><time datetime={note.updated_at}>{shortDate(note.updated_at)}</time></span>
              <span id={`tags-${note.id}`} class="row-tags">
                <span class="sr-only">{statusLabel(note.status)} · Revisi {note.revision}</span>
                {#if note.is_project_summary}<span class="badge">Ringkasan proyek</span>{/if}{#if note.connections?.superseded_by?.length}<span class="badge neutral">Sudah digantikan</span>{/if}{#if note.archived}<span class="badge neutral">Diarsipkan</span>{/if}{#if note.is_testing}<span class="badge testing-badge">Testing</span>{/if}{#if note.needs_review}<span class="badge neutral">Perlu ditinjau</span>{/if}
              </span>
            </button></li>
          {/each}
        </ul>
      {/if}
    </section>
    {@render reader()}
  </div>
</div>
