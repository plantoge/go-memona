<script lang="ts">
  import MemoryModal from '../src/lib/components/MemoryModal.svelte';
  import NoteEditor from '../src/lib/components/NoteEditor.svelte';
  let open = $state(false), fail = $state(false), busy = $state(false);
  let result = $state('');
</script>
<main style="padding:24px"><h1>Fixture modal — data sintetis</h1><button class="primary" type="button" onclick={() => open = true}>Memori baru</button><label class="pilihan"><input class="cek" type="checkbox" bind:checked={fail}>Simulasikan gagal simpan</label><label class="pilihan"><input class="cek" type="checkbox" bind:checked={busy}>Simulasikan sedang menyimpan</label><p id="result">{result}</p></main>
{#if open}<MemoryModal {busy} onclose={() => open = false}>{#snippet children(close)}<NoteEditor project="demo" saving={busy} oncancel={close} onsubmit={async input => { if (fail) return false; result = `Tersimpan: ${new TextEncoder().encode(input.content).length} byte`; open = false; return true; }} />{/snippet}</MemoryModal>{/if}
