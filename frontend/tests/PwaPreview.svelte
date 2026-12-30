<script lang="ts">
  import PwaControls from '../src/lib/components/PwaControls.svelte';
  import { pwaState } from '../src/lib/pwa';
  import ThemeControls from '../src/lib/components/ThemeControls.svelte';
  pwaState.set({secure:true,installed:false,canInstall:false,failed:false,updateReady:false});
</script>
<main><h1>Aplikasi Memona</h1><p>Data sintetis · petunjuk pemasangan, bukan pemasangan sungguhan.</p><ThemeControls />
  <PwaControls />
  <div class="fixture-controls"><button type="button" onclick={() => pwaState.update(s=>({...s,secure:false}))}>Simulasi HTTP LAN</button><button type="button" onclick={() => pwaState.update(s=>({...s,secure:true,updateReady:true}))}>Simulasi pembaruan</button></div>
</main>
<style>main { padding: 24px; max-width: 720px; margin: auto; }.fixture-controls { display: flex; gap: 12px; flex-wrap: wrap; margin-top: 24px; }</style>
