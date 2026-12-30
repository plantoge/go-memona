<script lang="ts">
  import { onMount, tick, untrack } from 'svelte';
  import MarkdownEditor from './MarkdownEditor.svelte';
  import type { Note, DuplicateCandidate } from '../types';
  import { initialNoteInput, noteEditorErrors, noteEditorInput, type NoteInput, type NoteEditorErrors } from '../note-editor';

  let { note, saving = false, onsubmit, oncancel, ondirty, onduplicates }: {
    note: Note; saving?: boolean; onsubmit: (input: NoteInput) => Promise<boolean>;
    oncancel: () => void; ondirty: (value: boolean) => void;
    onduplicates?: (input: NoteInput, excludeID: string) => Promise<DuplicateCandidate[]>;
  } = $props();
  const uid = $props.id();
  const initial = untrack(() => initialNoteInput(note));
  const baseline = JSON.stringify(initial);
  let input = $state<NoteInput>(initial);
  let errors = $state<NoteEditorErrors>({}), failure = $state(''), pending = $state(false);
  let errorBox = $state<HTMLDivElement>();
  let titleField: HTMLInputElement;
  let checking = $state(false), candidates = $state<DuplicateCandidate[]>([]), checkedText = $state('');
  const currentText = $derived(JSON.stringify([input.title, input.content]));
  async function checkDuplicates() {
    if (!onduplicates || busy || checking) return;
    const snapshot = currentText;
    checking = true; candidates = []; checkedText = '';
    try { const result = await onduplicates(noteEditorInput(input), note.id); if (snapshot === currentText) { candidates = result; checkedText = snapshot; } }
    catch { failure = 'Pemeriksaan kemiripan gagal. Anda tetap dapat menyimpan tanpa pemeriksaan.'; }
    finally { checking = false; }
  }
  const dirty = $derived(JSON.stringify(input) !== baseline);
  const busy = $derived(saving || pending);
  $effect(() => ondirty(dirty));
  onMount(() => {
    // The enclosing dialog must enter the top layer before focusing the document.
    void tick().then(() => titleField?.focus());
    const protect = (event: BeforeUnloadEvent) => {
      if (dirty || busy) { event.preventDefault(); event.returnValue = ''; }
    };
    window.addEventListener('beforeunload', protect);
    return () => window.removeEventListener('beforeunload', protect);
  });
  async function save(event: SubmitEvent) {
    event.preventDefault();
    if (busy) return;
    errors = noteEditorErrors(input); failure = '';
    if (!Object.keys(errors).length) {
      pending = true;
      try {
        if (!await onsubmit(noteEditorInput(input))) failure = 'Belum tersimpan. Periksa pesan server; tulisan Anda tetap tersedia. Jika revisi berubah, buka ulang catatan sebelum mencoba kembali.';
      } catch (error) { failure = error instanceof Error ? `${error.message} Tulisan Anda tetap tersedia.` : 'Gagal menyimpan. Tulisan Anda tetap tersedia; coba lagi setelah memeriksa koneksi.'; }
      finally { pending = false; }
    }
    if (failure || Object.keys(errors).length) { await tick(); errorBox?.focus(); }
  }
</script>

<form class="document-editor" onsubmit={save} aria-busy={busy}>
  <div class="document-actions">
    <p role="status">{busy ? 'Menyimpan…' : dirty ? 'Belum disimpan' : `Revisi ${note.revision}`}</p>
    <div class="actions"><button type="button" class="secondary" disabled={busy} onclick={oncancel}>Batal</button><button type="submit" class="primary" disabled={busy || !dirty}>{busy ? 'Menyimpan…' : 'Simpan perubahan'}</button></div>
  </div>
  <div class="document-canvas">
    {#if failure || Object.keys(errors).length}
      <div class="inline-error" role="alert" tabindex="-1" bind:this={errorBox!}>
        {#if failure}<p>{failure}</p>{/if}
        <ul>{#each Object.entries(errors) as [field, message]}<li><a href={`#${uid}-${field}`}>{message}</a></li>{/each}</ul>
      </div>
    {/if}
    <fieldset disabled={busy}>
      <label class="sr-only" for={`${uid}-title`}>Judul memori</label>
      <input class="document-title" id={`${uid}-title`} bind:this={titleField!} bind:value={input.title} aria-invalid={errors.title ? true : undefined} aria-describedby={errors.title ? `${uid}-title-error` : undefined} placeholder="Tanpa judul" />
      {#if errors.title}<p class="inline-error" id={`${uid}-title-error`}>{errors.title}</p>{/if}
      {#if note.kind === 'skill' && note.status === 'active'}<p class="hint">Perubahan skill terbit disimpan sebagai draf.</p>{/if}
      <p class="sr-only" id={`${uid}-content-label`}>Isi catatan Markdown</p>
      <MarkdownEditor id={`${uid}-content`} bind:value={input.content} documentMode disabled={busy} invalid={!!errors.content} describedby={errors.content ? `${uid}-content-error` : undefined} />
      {#if errors.content}<p class="inline-error" id={`${uid}-content-error`}>{errors.content}</p>{/if}
      <details open={!!errors.source || !!errors.status}>
        <summary>Properti catatan</summary>
        <div class="document-properties">
          <p class="hint">{note.project} · Setiap simpan membuat revisi baru. Isi menggunakan Markdown asli.</p>
          <label for={`${uid}-source`}>Sumber / bukti</label><input id={`${uid}-source`} bind:value={input.source} aria-invalid={errors.source ? true : undefined} aria-describedby={errors.source ? `${uid}-source-error` : undefined} />
          {#if errors.source}<p class="inline-error" id={`${uid}-source-error`}>{errors.source}</p>{/if}
          <label for={`${uid}-status`}>Status</label>
          <select id={`${uid}-status`} value={input.status} onchange={event => { input.status = event.currentTarget.value; if (input.status !== 'verified' && input.verified_at !== undefined) input.verified_at = ''; }} aria-invalid={errors.status ? true : undefined}>
            {#if input.kind === 'skill'}<option value="draft">Draf</option>{:else}<option value="unverified">Belum diverifikasi</option><option value="verified">Terverifikasi</option>{/if}
          </select>
          {#if input.verified_at}<p class="hint">Waktu verifikasi lama dipertahankan, bukan diperbarui otomatis. Periksa ulang sumber setelah perubahan isi.</p>{/if}
          {#if onduplicates}<button type="button" class="secondary" disabled={busy || checking} onclick={checkDuplicates}>{checking ? 'Memeriksa…' : 'Periksa catatan serupa'}</button>{/if}
          {#if checkedText === currentText}<p class="hint" role="status">{candidates.length ? `${candidates.length} kandidat serupa. Bukan keputusan duplikat; tidak digabung otomatis.` : 'Tidak ada kandidat serupa.'}</p><ul>{#each candidates as candidate}<li>{candidate.title} · {candidate.id}</li>{/each}</ul>{/if}
        </div>
      </details>
    </fieldset>
  </div>
</form>

<style>
  .document-editor { min-width: 0; }
  .document-actions { position: sticky; top: 0; z-index: 1; background: var(--surface); border-bottom: 1px solid var(--line); display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 12px 24px; }
  .document-actions p { margin: 0; color: var(--muted); font-size: .8125rem; }
  .actions { display: flex; gap: 8px; margin: 0; }
  .actions button { min-height: 44px; }
  .document-canvas { max-width: 56rem; margin: auto; padding: 32px 36px 48px; }
  fieldset { border: 0; padding: 0; margin: 0; min-width: 0; }
  input.document-title { width: 100%; font: inherit; font-size: clamp(1.8rem, 4vw, 2.75rem); font-weight: 700; letter-spacing: -.035em; background: transparent; border: 0; box-shadow: none; padding: 8px 4px; margin-bottom: 20px; }
  .document-title:focus-visible { outline: 2px solid var(--accent); }
  summary { min-height: 44px; padding-block: 12px; color: var(--muted); cursor: pointer; }
  .document-properties { display: grid; gap: 8px; padding-block: 12px; }
  .document-properties input, select { width: 100%; }
  @media (max-width: 600px) { .document-actions { padding: 10px 16px; flex-wrap: wrap; } .document-canvas { padding: 20px 16px 32px; } }
</style>
