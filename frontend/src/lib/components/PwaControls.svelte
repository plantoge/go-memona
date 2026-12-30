<script lang="ts">
  import { tick } from 'svelte';
  import { pwaState, installPwa } from '../pwa';
  let dialog: HTMLDialogElement;
  let busy = $state(false), message = $state('');
  let opener: HTMLButtonElement;
  const uid = $props.id();
  async function open() { message = ''; await tick(); dialog.showModal(); }
  async function install() {
    if (busy) return;
    busy = true;
    try { message = await installPwa() ? 'Permintaan pemasangan diterima. Ikuti petunjuk browser.' : 'Pemasangan dibatalkan. Anda tetap dapat memakai Memona di browser.'; }
    catch { message = 'Pemasangan belum berhasil. Coba melalui menu browser.'; }
    finally { busy = false; }
  }
</script>

<button type="button" class="pwa-button secondary" aria-label={$pwaState.installed ? 'Informasi aplikasi Memona' : 'Pasang aplikasi Memona'} title="Aplikasi Memona" aria-haspopup="dialog" bind:this={opener!} onclick={open}>
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="2" width="14" height="20" rx="3"/><path d="M12 6v9m-3-3 3 3 3-3M10 19h4"/></svg>
  <span>Aplikasi</span>
</button>
<dialog class="pwa-dialog" bind:this={dialog!} aria-labelledby={`${uid}-title`} onclose={() => opener?.focus()}>
  <div class="dialog-top"><h2 id={`${uid}-title`}>Memona di perangkat Anda</h2><button type="button" class="secondary" onclick={() => dialog.close()} aria-label="Tutup informasi aplikasi">Tutup</button></div>
  {#if $pwaState.installed}
    <p>Memona sedang dibuka dalam mode aplikasi.</p>
  {:else if !$pwaState.secure}
    <p>Pemasangan memerlukan <strong>HTTPS</strong> atau localhost. Alamat HTTP IP jaringan tidak mendukung PWA.</p>
    <p class="hint">Gunakan alamat HTTPS Memona yang disiapkan administrator. Jangan menonaktifkan keamanan browser.</p>
  {:else if $pwaState.canInstall}
    <p>Pasang Memona untuk membukanya langsung dari layar utama atau desktop, dalam jendela aplikasi tersendiri.</p>
    <button type="button" class="primary" disabled={busy} onclick={install}>{busy ? 'Membuka pemasangan…' : 'Pasang Memona'}</button>
  {:else}
    <p>Jika browser mendukung, buka menu browser lalu pilih <strong>Pasang aplikasi</strong> atau <strong>Tambahkan ke layar utama</strong>.</p>
    <p class="hint">Di iPhone/iPad: gunakan Safari, buka Bagikan, lalu Tambahkan ke Layar Utama. Pilihan pemasangan bergantung browser dan perangkat.</p>
  {/if}
  <p class="hint">Koneksi ke server tetap diperlukan. Catatan, sesi, dan key tidak disimpan untuk akses offline. Tidak ada antrean simpan otomatis saat koneksi putus.</p>
  {#if $pwaState.failed}<p role="status" class="hint">Fitur offline belum siap. Memona tetap bisa digunakan online; coba lagi setelah membuka ulang aplikasi.</p>{/if}
  {#if $pwaState.updateReady}<p role="status" class="hint">Pembaruan tersedia. Simpan pekerjaan, lalu tutup semua tab dan jendela Memona sebelum membuka kembali. Editor tidak dimuat ulang otomatis.</p>{/if}
  {#if message}<p role="status">{message}</p>{/if}
</dialog>

<style>
  .pwa-button { display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-width: 44px; min-height: 44px; width: auto; padding: 8px 12px; }
  :global(.admin-top-actions) .pwa-button span { display: none; }
  .pwa-dialog { width: min(520px, calc(100% - 32px)); }
  .pwa-dialog h2 { font-size: 1.25rem; }
  .pwa-dialog button { width: auto; height: auto; min-height: 44px; padding: 10px 16px; border-radius: 12px; }
  @media (max-width: 850px) { .pwa-button span { display: none; } .pwa-button { padding: 8px; } }
</style>
