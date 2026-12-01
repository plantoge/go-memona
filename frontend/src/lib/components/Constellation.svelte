<script lang="ts">
  import { constellation, mapCenter } from '../constellation';
  import { date, type Note } from '../types';
  import Icon from './Icon.svelte';

  let { note, recent, disabled, onopen, onrelations }: {
    note: Note; recent: Note[]; disabled: boolean; onopen: (id: string) => void; onrelations: () => void;
  } = $props();
  const map = $derived(constellation(note.connections));
</script>

<aside class="constellation-panel" aria-labelledby="constellation-heading">
  <div class="constellation-heading"><h2 id="constellation-heading">Konstelasi</h2><span>{map.total} relasi</span></div>
  <!-- The numbered link list provides the same information as the decorative map. -->
  <svg class="constellation-map" viewBox="0 0 280 192" aria-hidden="true" focusable="false">
    {#each map.nodes as node (node.ref.id)}
      <line x1={mapCenter.x} y1={mapCenter.y} x2={node.x} y2={node.y} />
    {/each}
    <circle class="halo" cx={mapCenter.x} cy={mapCenter.y} r="30" />
    <circle class="core" cx={mapCenter.x} cy={mapCenter.y} r="17" />
    {#each map.nodes as node, index (node.ref.id)}
      <circle class="satellite" class:other-project={node.ref.project !== note.project} cx={node.x} cy={node.y} r="13" />
      <text x={node.x} y={node.y} text-anchor="middle" dominant-baseline="central">{index + 1}</text>
    {/each}
  </svg>
  {#if map.nodes.length}
    <ol class="constellation-links">
      {#each map.nodes as { ref }, index (ref.id)}
        <li><button class="reader-link" type="button" {disabled} onclick={() => onopen(ref.id)}>
          <span class="constellation-index" aria-hidden="true">{index + 1}</span>
          <span>{ref.title || 'Tanpa judul'}{#if ref.project !== note.project || ref.archived}<small>{[ref.project !== note.project ? ref.project : '', ref.archived ? 'Diarsipkan' : ''].filter(Boolean).join(' · ')}</small>{/if}</span>
          <Icon name="arrow" />
        </button></li>
      {/each}
    </ol>
    {#if map.total > map.nodes.length || note.connections?.truncated}
      <button class="reader-more" type="button" {disabled} onclick={onrelations}>Lihat daftar relasi <Icon name="arrow" /></button>
    {/if}
  {:else}
    <p class="muted">Belum ada memori terhubung.</p>
  {/if}
  <h3>Jejak revisi</h3>
  <ol class="constellation-history">
    {#each recent as revision (revision.revision)}
      <li><strong>Revisi {revision.revision}</strong><span>{date(revision.updated_at)}{revision.author ? ` · ${revision.author}` : ''}</span></li>
    {/each}
  </ol>
</aside>
