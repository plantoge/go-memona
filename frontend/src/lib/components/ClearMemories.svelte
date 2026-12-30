<script lang="ts">
  import MemoryModal from './MemoryModal.svelte';
  let { busy, onclear }: { busy: boolean; onclear: (confirmation: string) => Promise<boolean> } = $props();
  let open = $state(false), confirmation = $state(''), acknowledged = $state(false), pending = $state(false), error = $state('');
  const uid = $props.id();
  const locked = $derived(busy || pending);
  const ready = $derived(acknowledged && confirmation === 'KOSONGKAN SEMUA MEMORI');
  function reset() { open = false; confirmation = ''; acknowledged = false; error = ''; }
  async function submit(event: SubmitEvent) {
    event.preventDefault();
    if (locked || !ready) return;
    pending = true; error = '';
    try {
      if (await onclear(confirmation)) reset();
      else error = 'Pengosongan belum berhasil. Muat ulang data untuk memeriksa hasil sebelum mencoba kembali.';
    } catch { error = 'Hasil pengosongan belum dapat dipastikan. Muat ulang data sebelum mencoba kembali.'; }
    finally { pending = false; }
  }
</script>
<button type="button" class="danger clear-memories-trigger" aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? uid : undefined} disabled={locked} onclick={() => open = true}>Kosongkan memori</button>
{#if open}<MemoryModal id={uid} title="Kosongkan semua memori?" closeLabel="Batalkan pengosongan memori" compact busy={locked} isDirty={false} {error} onclose={reset}>
  {#snippet children(close)}
    <p class="clear-warning"><strong>Penghapusan permanen, bukan arsip.</strong></p>
    <p>Seluruh catatan, skill, arsip, dan histori di <strong>semua proyek dan workspace</strong> instalasi ini akan dihapus. Filter atau pilihan catatan di halaman tidak membatasi penghapusan.</p>
    <p>Akun, API key, konfigurasi, dan jenis catatan tetap ada. Backup eksternal tidak ikut dihapus.</p>
    <p>Isi tidak dapat dipulihkan melalui aplikasi. Jika diperlukan, buat backup konsisten terlebih dahulu sesuai prosedur operator.</p>
    <form onsubmit={submit}><fieldset disabled={locked}>
      <label for={`${uid}-confirmation`}>Ketik <strong>KOSONGKAN SEMUA MEMORI</strong></label>
      <input id={`${uid}-confirmation`} bind:value={confirmation} autocomplete="off" spellcheck="false" required />
      <label class="pilihan clear-ack"><input class="cek" type="checkbox" bind:checked={acknowledged} /><span>Saya memahami seluruh memori dan historinya dihapus permanen.</span></label>
      <div class="clear-actions"><button type="button" class="secondary" onclick={close}>Batal</button><button type="submit" class="danger" disabled={!ready}>{locked ? 'Mengosongkan…' : 'Ya, hapus permanen'}</button></div>
    </fieldset></form>
  {/snippet}
</MemoryModal>{/if}
<style>
  .clear-memories-trigger { min-height: 44px; }
  .clear-warning { color: var(--danger); margin-top: 0; }
  fieldset { border: 0; padding: 0; margin: 0; min-width: 0; }
  label { display: block; margin-bottom: 8px; }
  .clear-ack { display: flex; align-items: flex-start; gap: 10px; margin-block: 16px; }
  .clear-ack input { flex: none; }
  .clear-actions { display: flex; justify-content: flex-end; flex-wrap: wrap; gap: 8px; }
</style>
