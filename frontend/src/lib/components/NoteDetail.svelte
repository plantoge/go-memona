<script lang="ts">
  import { onMount } from 'svelte';
  import { animate } from 'motion';
  import { date, shortDate, kindLabels, statusLabel, type Note, type NoteDetail, type ConnectionInput } from '../types';
  import { connectionInput } from '../connections';
  import DocumentEditor from './DocumentEditor.svelte';
  import MemoryModal from './MemoryModal.svelte';
  import NoteBody from './NoteBody.svelte';
  import { compareNoteLines, type NoteInput } from '../note-editor';
  import { compareRevisionMetadata } from '../revision-metadata';
  import { relationGroups, constellation } from '../constellation';
  import Icon from './Icon.svelte';
  import Constellation from './Constellation.svelte';
  import { slidingPill } from '../sliding-pill';
  import { loadFullContent } from '../full-content';
  let { detail, loading, saving, error, contentFirst = false, embedded = false, narrow = false, recent = [], onclose, onretry, onchange, onopen, onsaveconnections, onsavecontent = undefined, onduplicates, onhistory, onrestoreskill }: {
    detail: NoteDetail | null; loading: boolean; saving: boolean; error: string; contentFirst?: boolean;
    embedded?: boolean; narrow?: boolean; recent?: Note[]; onretry?: () => void;
    onclose: () => void; onchange: (action: 'archive' | 'restore' | 'publish') => void;
    onopen: (id: string) => void; onsaveconnections: (input: ConnectionInput) => Promise<boolean>;
    onsavecontent?: (input: NoteInput) => Promise<boolean>;
    onduplicates?: (input: NoteInput, excludeID: string) => Promise<import('../types').DuplicateCandidate[]>;
    onhistory?: (before: number) => Promise<void>;
    onrestoreskill?: (revision: number) => Promise<void>;
  } = $props();
  let dialog = $state<HTMLDialogElement>();
  let heading = $state<HTMLHeadingElement>();
  let errorBox = $state<HTMLParagraphElement>();
  let formErrorBox = $state<HTMLParagraphElement>();
  let editing = $state(false), summaryFlag = $state(false), related = $state(''), replaces = $state(''), formError = $state('');
  let editorID = $state('');
  let editingContent = $state(false);
  let editorNote = $state<Note | null>(null), editorDirty = $state(false);
  let editRequest = 0;
  let loadingFull = $state(false), fullError = $state('');
  async function editFullContent() {
    if (!detail || loadingFull || busy || detail.note.archived || !onsavecontent) return;
    const snapshot = detail, requestID = ++editRequest;
    editingContent = true; editorNote = null; editorDirty = false; fullError = '';
    if (!snapshot.content_truncated) { editorNote = { ...snapshot.note }; return; }
    loadingFull = true;
    try {
      const request=async <T,>(path:string):Promise<T>=>{const response=await fetch(path,{credentials:'same-origin',cache:'no-store'});if(!response.ok)throw new Error('Isi lengkap gagal dimuat. Unduh Markdown atau coba lagi.');return response.json();};
      const content=await loadFullContent(request,`/api/notes/${snapshot.note.id}/content-page`,snapshot.note);
      if (requestID === editRequest && editingContent && detail === snapshot) editorNote = { ...snapshot.note, content };
    } catch(e) { if (requestID === editRequest) fullError=e instanceof Error?e.message:'Gagal memuat isi lengkap.'; }
    finally { if (requestID === editRequest) loadingFull=false; }
  }
  function closeEditor() { editRequest++; editingContent = false; editorNote = null; editorDirty = false; loadingFull = false; fullError = ''; }
  const busy = $derived(saving || loading);
  let section = $state<'body' | 'history' | 'relations' | 'management'>('body');
  let relationButton = $state<HTMLButtonElement>();
  const sections = [{ id: 'body', label: 'Isi' }, { id: 'history', label: 'Riwayat', icon: 'history' }, { id: 'relations', label: 'Relasi', icon: 'graph' }] as const;
  let fromRevision = $state(0), toRevision = $state(0);
  const comparison = $derived.by(() => {
    const before = detail?.history?.find(note => note.revision === Number(fromRevision));
    const after = detail?.history?.find(note => note.revision === Number(toRevision));
    return before && after ? { ...compareNoteLines(before.content, after.content), metadata: compareRevisionMetadata(before, after) } : null;
  });
  $effect(() => {
    if (detail?.note && editorID !== detail.note.id) {
      editorID = detail.note.id; editing = false; closeEditor();
      section = 'body';
    }
  });
  $effect(() => {
    if (detail?.note) {
      toRevision = detail.history?.[0]?.revision ?? detail.note.revision;
      fromRevision = detail.history?.[1]?.revision ?? toRevision;
    }
  });
  async function saveContent(input: NoteInput): Promise<boolean> {
    if (!onsavecontent) return false;
    if (!editorNote || detail?.note.id !== editorNote.id || detail.note.revision !== editorNote.revision) throw new Error('Revisi berubah. Buka ulang catatan sebelum menyimpan.');
    const saved = await onsavecontent(input);
    if (saved) closeEditor();
    return saved;
  }
  $effect(() => { if (!embedded && detail && !loading) heading?.focus(); });
  $effect(() => { if (formError) formErrorBox?.focus(); });
  $effect(() => { if (error) errorBox?.focus(); });
  function editConnections() {
    if (!detail) return;
    summaryFlag = !!detail.note.is_project_summary;
    related = (detail.note.related_to || []).join('\n'); replaces = (detail.note.supersedes || []).join('\n');
    formError = ''; editing = true;
  }
  async function save(event: SubmitEvent) {
    event.preventDefault(); if (!detail || saving) return;
    formError = '';
    try {
      const input = connectionInput(summaryFlag, related, replaces, detail.note.id);
      if (input.supersedes.length && !window.confirm('Relasi menggantikan akan mengecualikan catatan target dari get_context. Lanjutkan?')) return;
      if (await onsaveconnections(input)) editing = false;
    } catch (e) { formError = e instanceof Error ? e.message : 'Relasi tidak valid.'; }
  }
  function showRelations() {
    section = 'relations';
    relationButton?.focus();
  }
  onMount(() => {
    if (embedded || !dialog) return;
    dialog.showModal();
    if (contentFirst && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const animation = animate(dialog, { opacity: [0,1], scale: [.97,1] }, { duration: .22 });
      return () => animation.stop();
    }
  });
</script>

{#snippet notices(note: Note)}
    {#if note.is_project_summary}<p class="badge">Ringkasan proyek · diprioritaskan dalam konteks</p>{/if}
    {#if note.needs_review}<p class="inline-error" role="status">Perlu ditinjau: penulis menandai keraguan atau review yang belum selesai. Jangan anggap status terverifikasi sebagai penyelesaian keraguan ini.</p>{/if}
    {#if note.verified_at}<p class="hint">Waktu verifikasi yang dinyatakan penulis: {date(note.verified_at)}. Bukan pemeriksaan otomatis.</p>{/if}
    {#if note.is_testing}<p class="badge">Testing / sintetis · tidak dimasukkan ke context default</p>{/if}
    {#if note.connections?.superseded_by?.length}<p class="inline-error" role="status">Catatan ini sudah digantikan. Lihat penggantinya di bagian relasi; catatan ini tidak dimasukkan ke get_context.</p>{/if}
{/snippet}

{#snippet metadata(note: Note)}
    <dl class="metadata">
      {#each Object.entries({ ID: note.id, Proyek: note.project, [note.kind === 'skill' ? 'Publikasi skill' : 'Verifikasi']: statusLabel(note.status), Pengarsipan: note.archived ? 'Diarsipkan' : 'Tidak diarsipkan', Sumber: note.source, Penulis: note.author, Revisi: note.revision, Dibuat: date(note.created_at), Diperbarui: date(note.updated_at) }) as [label, value]}
        <div><dt>{label}</dt><dd>{value || '—'}</dd></div>
      {/each}
    </dl>
    {#if note.status === 'verified'}<p class="hint">Terverifikasi berarti sumber dicatat oleh penulis; bukan jaminan pemeriksaan otomatis oleh Memona.</p>{/if}
    <div class="actions">
      {#if onsavecontent && !note.archived && !editingContent}<button type="button" class="secondary" aria-haspopup="dialog" disabled={busy || editing || loadingFull} onclick={editFullContent}>Modifikasi</button>{/if}
      <a class="button secondary" href={`/api/notes/${note.id}/download?revision=${note.revision}`} download>Unduh Markdown lengkap</a>
      {#if !note.archived && note.kind === 'skill' && note.status === 'draft'}<button type="button" class="primary" disabled={busy} onclick={() => onchange('publish')}>Terbitkan sebagai skill</button>{/if}
      {#if note.archived}<button type="button" class="secondary" disabled={busy} onclick={() => onchange('restore')}>Pulihkan dari arsip</button>
      {:else}<button type="button" class="danger" disabled={busy} onclick={() => onchange('archive')}>Arsipkan memori</button>{/if}
    </div>
    {#if note.skill_metadata}<section aria-label="Metadata skill"><h3>Metadata skill</h3><dl class="metadata">{#each Object.entries({ Pemicu: note.skill_metadata.trigger, Versi: note.skill_metadata.version, Kompatibilitas: (note.skill_metadata.compatibility || []).join(', '), 'Bukti pengujian': note.skill_metadata.test_evidence }) as [label, value]}<div><dt>{label}</dt><dd>{value || '—'}</dd></div>{/each}</dl><p class="hint">Pernyataan penulis, bukan pemeriksaan otomatis Memona.</p></section>{/if}
{/snippet}

{#snippet article(html: string)}
  {#if detail?.content_truncated}<p class="hint" role="status">Pratinjau bagian awal ({(detail.content_next_offset! / 1024).toLocaleString('id-ID',{maximumFractionDigits:1})} KiB dari {(detail.content_bytes! / 1024).toLocaleString('id-ID',{maximumFractionDigits:1})} KiB). Isi tersimpan utuh; unduh Markdown lengkap. Editor memuat seluruh isi sebelum perubahan agar tidak menyimpan pratinjau sebagai pengganti.</p>{/if}
  {#if detail}{#key detail.note.id}<NoteBody content={detail.note.content} {html} downloadURL={`/api/notes/${detail.note.id}/download?revision=${detail.note.revision}`} />{/key}{/if}
{/snippet}

{#snippet relations(note: Note)}
    <section class="note-connections" aria-labelledby="connections-title">
      <div class="section-heading"><h3 id="connections-title">Hubungan catatan</h3>{#if !note.archived && !editing}<button type="button" class="secondary" disabled={busy || editingContent} onclick={editConnections}>Atur ringkasan & relasi</button>{/if}</div>
      {#if note.connections}
        {#each relationGroups(note.connections) as group}
          <h4>{group.label}</h4>
          <ul class="relation-list">{#each group.items as ref (ref.id)}<li><button type="button" class="note-link" disabled={busy} onclick={() => onopen(ref.id)}>{ref.title}{ref.archived ? ' (diarsipkan)' : ''}{#if embedded}<Icon name="arrow" />{/if}</button><code>{ref.id}</code></li>{:else}<li class="muted">Tidak ada.</li>{/each}</ul>
        {/each}
        {#if note.connections.truncated}<p class="hint">Maksimal 20 referensi per jenis ditampilkan. Hasil terpotong.</p>{/if}
      {/if}
      {#if editing}
        <form class="connection-form" onsubmit={save} aria-busy={saving}>
          <p id="relation-help" class="hint">ID catatan dalam proyek {note.project}, dipisahkan baris/koma. Maks. 20 per jenis. Mengosongkan daftar akan menghapus relasi pada revisi baru, bukan menghapus catatan.</p>
          {#if formError}<p id="relation-error" role="alert" class="inline-error" tabindex="-1" bind:this={formErrorBox}>{formError} <a href="#related-ids">Periksa terkait</a> · <a href="#supersedes-ids">Periksa menggantikan</a></p>{/if}
          <label class="pilihan"><input type="checkbox" class="cek" bind:checked={summaryFlag} disabled={saving || !['hub', 'knowledge'].includes(note.kind)}> <span>Ringkasan proyek</span></label>
          <p class="hint">Hanya satu ikhtisar nonarsip per proyek; jenis hub atau pengetahuan. Anggaran context AI terpisah dari isi lengkap yang disimpan. Perubahan metadata skill aktif mengembalikannya ke draf.</p>
          <label for="related-ids">Terkait dengan (ID)</label><textarea id="related-ids" bind:value={related} disabled={saving} rows="3" aria-describedby={formError ? 'relation-help relation-error' : 'relation-help'} aria-invalid={formError ? true : undefined}></textarea>
          <label for="supersedes-ids">Menggantikan (ID)</label><textarea id="supersedes-ids" bind:value={replaces} disabled={saving} rows="3" aria-describedby={formError ? 'relation-help relation-error' : 'relation-help'} aria-invalid={formError ? true : undefined}></textarea>
          <div class="actions"><button type="submit" class="primary" disabled={saving}>{saving ? 'Menyimpan…' : 'Simpan revisi metadata'}</button><button type="button" class="secondary" disabled={saving} onclick={() => { editing = false; }}>Batal</button></div>
        </form>
      {/if}
    </section>
{/snippet}

{#snippet history(current: NoteDetail)}
    {@const note = current.note}
    <details><summary>Bandingkan isi & metadata revisi</summary>
      <p class="hint">Perbandingan pratinjau revisi pada halaman yang dimuat, berdasarkan posisi baris. Maksimal 200 baris / 20000 karakter per sisi. Unduh setiap revisi untuk pemeriksaan lengkap.</p>
      <div class="revision-selectors">
        <label>Dari revisi <select bind:value={fromRevision}>{#each current.history || [] as revision}<option value={revision.revision}>Revisi {revision.revision}</option>{/each}</select></label>
        <label>Ke revisi <select bind:value={toRevision}>{#each current.history || [] as revision}<option value={revision.revision}>Revisi {revision.revision}</option>{/each}</select></label>
      </div>
      {#if comparison}
        <h4>Perubahan metadata</h4>
        <p class="hint">Perbedaan deklarasi penulis, bukan keputusan otomatis tentang kebenaran atau keamanan skill. Maks. 2000 karakter per nilai.</p>
        {#each comparison.metadata as change (change.label)}<article class="history-item"><h4>{change.label}</h4><dl class="metadata"><div><dt>Dari revisi {fromRevision}</dt><dd>{change.before || '—'}</dd></div><div><dt>Ke revisi {toRevision}</dt><dd>{change.after || '—'}</dd></div></dl>{#if change.truncated}<p class="hint">Nilai terpotong; periksa detail revisi.</p>{/if}</article>{:else}<p class="hint">Tidak ada perubahan metadata yang dibandingkan.</p>{/each}
        <h4>Perubahan isi</h4>
        {#if comparison.truncated}<p class="hint" role="status">Perbandingan terpotong. Lihat riwayat revisi untuk isi lengkap.</p>{/if}
        <!-- Keyboard focus enables arrow-key scrolling of this bounded text region. -->
        <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
        <div class="revision-comparison" role="region" aria-label="Perbandingan isi revisi" tabindex="0">
          <table><thead><tr><th scope="col">Baris</th><th scope="col">Dari revisi {fromRevision}</th><th scope="col">Ke revisi {toRevision}</th></tr></thead><tbody>
            {#each comparison.lines as line}<tr class:changed={line.changed}><th scope="row">{line.number}{#if line.changed}<span class="change-label"> · Berubah</span>{/if}</th><td><pre>{line.before ?? '—'}</pre></td><td><pre>{line.after ?? '—'}</pre></td></tr>{/each}
          </tbody></table>
        </div>
      {:else}<p class="empty-state">Pilih dua revisi untuk dibandingkan.</p>{/if}
    </details>
    <details open={embedded}><summary>Riwayat revisi</summary><div class="stack">
      {#if onhistory}<div class="actions"><button type="button" class="secondary" disabled={saving} onclick={() => onhistory?.(0)}>Revisi terbaru</button><button type="button" class="secondary" disabled={saving || !current.history_next_before} onclick={() => onhistory?.(current.history_next_before!)}>Revisi lebih lama</button></div><p class="hint">Maksimal 20 revisi per halaman; halaman sebelumnya diganti, bukan dikumpulkan.</p>{/if}
      {#each current.history || [] as revision (revision.revision)}
        {#if onrestoreskill && note.kind === 'skill' && !note.archived && revision.revision !== note.revision}<button type="button" class="secondary" disabled={saving} onclick={() => onrestoreskill?.(revision.revision)}>Salin isi revisi {revision.revision} ke draf baru</button>{/if}
         <article class="history-item"><h3>Revisi {revision.revision} · {revision.title}</h3><p class="muted">{revision.author} · {date(revision.updated_at)}</p><p class="hint">Pratinjau awal, bukan seluruh isi revisi. Status: {statusLabel(revision.status)} · Testing: {revision.is_testing ? 'Ya' : 'Tidak'} · Ringkasan: {revision.is_project_summary ? 'Ya' : 'Tidak'} · Terkait: {(revision.related_to || []).join(', ') || '—'} · Menggantikan: {(revision.supersedes || []).join(', ') || '—'}</p><a href={`/api/notes/${note.id}/download?revision=${revision.revision}`} download>Unduh revisi lengkap</a><pre class="history-content">{revision.content || '(Tanpa isi)'}</pre></article>
      {:else}<p class="empty-state">Belum ada riwayat revisi.</p>{/each}
    </div></details>
{/snippet}

{#snippet headingStatus()}
  <p id="detail-status" class:sr-only={embedded} role="status">{loading ? 'Memuat detail…' : saving ? 'Menyimpan perubahan…' : detail ? `Revisi ${detail.note.revision} dimuat.` : 'Detail gagal dimuat.'}</p>
  {#if error}<p id="detail-error" role="alert" tabindex="-1" bind:this={errorBox}>{error}</p>{/if}
{/snippet}

{#if embedded}
  <section class="note-reader" aria-labelledby="detail-title">
    {#if narrow}<div class="reader-mobile-actions">
      <button type="button" class="reader-back" disabled={saving} onclick={onclose}><Icon name="back" /> Kembali ke daftar</button>
      {#if detail}<button type="button" class="reader-actions-toggle" aria-label="Metadata & tindakan" title="Metadata & tindakan" aria-pressed={section === 'management'} aria-controls="reader-content" disabled={busy} onclick={() => { section = section === 'management' ? 'body' : 'management'; }}><Icon name="more" /></button>{/if}
    </div>{/if}
    {#if detail}
      {@const note = detail.note}
      <div class="reader-crumb"><Icon name="projects" /> <span>{note.project}</span></div>
    {/if}
    <h2 id="detail-title" tabindex="-1">{detail?.note.title || (loading ? 'Memuat memori…' : 'Detail memori')}</h2>
    {@render headingStatus()}
    {#if onretry && !detail && !loading}<button type="button" class="secondary" onclick={onretry}>Coba lagi</button>{/if}
    {#if detail}
      {@const note = detail.note}
      {@const related = constellation(note.connections).nodes[0]?.ref}
      <p class="reader-meta"><span class:verified={note.status === 'verified'}>{#if note.status === 'verified'}<Icon name="verified" />{/if}{statusLabel(note.status)}</span><span>Revisi {note.revision}</span><time datetime={note.updated_at}>{shortDate(note.updated_at)}</time>{#if note.archived}<span>Diarsipkan</span>{/if}</p>
      <div class="reader-toolbar">
      <div class="reader-sections slider" role="group" aria-label="Bagian memori" use:slidingPill>
        {#each sections as item (item.id)}
          {#if item.id === 'relations'}
            <button type="button" bind:this={relationButton!} aria-pressed={section === item.id} aria-controls="reader-content" disabled={saving} onclick={() => { section = item.id; }}><Icon name={item.icon} />{item.label}</button>
          {:else}
            <button type="button" aria-pressed={section === item.id} aria-controls="reader-content" disabled={saving} onclick={() => { section = item.id; }}>{#if item.id === 'history'}<Icon name={item.icon} />{/if}{item.label}</button>
          {/if}
        {/each}
      </div>
      {#if onsavecontent && !note.archived}<button type="button" class="secondary" aria-haspopup="dialog" disabled={busy || editing || loadingFull || editingContent} onclick={editFullContent}>Modifikasi</button>{/if}
      </div>
      <div id="reader-content">
        {#if section === 'body'}
          {@render notices(note)}
          {@render article(detail.html)}
          {#if related}<div class="reader-crosslink"><p>Baca juga</p><button type="button" class="reader-link" disabled={busy} onclick={() => onopen(related.id)}><Icon name={related.kind === 'skill' ? 'skills' : 'notes'} /><span>{related.title || 'Tanpa judul'}</span><Icon name="arrow" /></button></div>{/if}
          {#if !narrow}<details class="reader-management"><summary>Metadata & tindakan</summary>{@render metadata(note)}</details>{/if}
        {:else if section === 'history'}
          {@render history(detail)}
        {:else if section === 'management'}
          <div class="reader-management"><h3>Metadata & tindakan</h3>{@render metadata(note)}</div>
        {:else}
          {@render relations(note)}
        {/if}
      </div>
    {/if}
  </section>
  {#if detail}<Constellation note={detail.note} {recent} disabled={busy} {onopen} onrelations={showRelations} />{/if}
{:else}
  <dialog class:ocean-reader={contentFirst} bind:this={dialog!} aria-labelledby="detail-title" onclose={onclose} oncancel={(event) => { if (saving) event.preventDefault(); }}>
    <div class="dialog-top"><span class="dialog-kind">Detail memori</span><button type="button" class="secondary" disabled={saving} onclick={() => dialog?.close()}>Tutup</button></div>
    <h2 id="detail-title" tabindex="-1" bind:this={heading!}>{detail?.note.title || 'Detail memori'}</h2>
    {@render headingStatus()}
    {#if detail && !loading}
      {@render notices(detail.note)}
      {#if contentFirst}{@render article(detail.html)}{/if}
      {@render metadata(detail.note)}
      {#if !contentFirst}{@render article(detail.html)}{/if}
      {@render relations(detail.note)}
      {@render history(detail)}
    {/if}
  </dialog>
{/if}

{#if editingContent && detail && onsavecontent}
  <MemoryModal large title="Modifikasi memori" busy={busy} error={fullError || error} isDirty={editorDirty} onclose={closeEditor}>
    {#snippet children(close)}
      {#if loadingFull}<p class="editor-load" role="status">Memuat seluruh isi catatan…</p>
      {:else if editorNote}<DocumentEditor note={editorNote} saving={busy} {onduplicates} ondirty={value => editorDirty = value} onsubmit={saveContent} oncancel={close} />
      {:else}<div class="editor-load"><button type="button" class="secondary" onclick={editFullContent}>Coba lagi</button></div>{/if}
    {/snippet}
  </MemoryModal>
{/if}

<style>
  .reader-toolbar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; margin-block: 20px; }
  .reader-toolbar .reader-sections { margin: 0; }
  .reader-toolbar > button { min-height: 44px; }
  .editor-load { padding: 32px; }
  .revision-selectors { display: flex; flex-wrap: wrap; gap: 1rem; margin: 1rem 0; }
  .revision-selectors label { display: grid; gap: .4rem; }
  .revision-comparison { max-height: 32rem; overflow: auto; }
  table { width: 100%; border-collapse: collapse; table-layout: fixed; }
  th, td { text-align: left; vertical-align: top; padding: .5rem; border: 1px solid var(--line); }
  th:first-child { width: 6rem; }
  td pre { white-space: pre-wrap; overflow-wrap: anywhere; margin: 0; }
  .changed td { border-inline-start-width: 3px; }
  .change-label { font-size: .8rem; }
dialog.ocean-reader{width:min(70rem,calc(100vw - 24px));max-width:none;max-height:92dvh;min-height:min(65dvh,42rem);margin:auto;border-radius:20px}dialog.ocean-reader::backdrop{background:#020d1666;backdrop-filter:blur(2px)}</style>
