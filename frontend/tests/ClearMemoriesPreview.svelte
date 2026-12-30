<script lang="ts">
  import ClearMemories from '../src/lib/components/ClearMemories.svelte';
  let busy = $state(false), fail = $state(false), calls = $state(0);
  let resolveSave: (() => void) | undefined;
  // Entirely synthetic: never calls an API or deletes files.
  async function clear() { calls++; await new Promise<void>(resolve => resolveSave = resolve); return !fail; }
</script>
<main style="padding:24px"><h1>Fixture kosongkan memori — data sintetis</h1>
  <label class="pilihan"><input id="busy" class="cek" type="checkbox" bind:checked={busy}>Simulasikan sibuk</label>
  <label class="pilihan"><input id="fail" class="cek" type="checkbox" bind:checked={fail}>Simulasikan gagal</label>
  <ClearMemories {busy} onclear={clear} />
  <button id="finish" type="button" class="secondary" onclick={() => resolveSave?.()}>Selesaikan simulasi</button>
  <p id="calls">{calls}</p>
</main>
