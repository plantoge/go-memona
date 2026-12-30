<script lang="ts">
  let { content, html, downloadURL }: { content: string; html: string; downloadURL: string } = $props();
  let source = $state(false), wrap = $state(true);
  const uid = $props.id();
</script>

<section class="document-viewer" aria-label="Dokumen Markdown">
  <div class="document-tools">
    <div class="document-modes" role="group" aria-label="Tampilan dokumen">
      <button type="button" aria-pressed={!source} aria-controls={`${uid}-body`} onclick={() => source = false}>Pratinjau</button>
      <button type="button" aria-pressed={source} aria-controls={`${uid}-body`} onclick={() => source = true}>Sumber Markdown</button>
    </div>
    <div class="document-actions">{#if source}<button type="button" aria-pressed={wrap} onclick={() => wrap = !wrap}>Bungkus baris</button>{/if}<a href={downloadURL} download>Unduh lengkap</a></div>
  </div>
  <div id={`${uid}-body`}>
    {#if source}
      <p class="hint">Sumber asli · hanya baca. Gunakan Modifikasi untuk mengubah dokumen.</p>
      <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
      <pre class="document-source" class:wrap tabindex="0" role="region" aria-label="Sumber Markdown hanya baca"><code>{content || '(Tanpa isi)'}</code></pre>
    {:else}
      <article class="prose" aria-label="Isi memori">
        <!-- Only safe-mode server rendering from our same-origin authenticated API. -->
        {#if html.trim()}{@html html}{:else}<p>Memori ini belum memiliki isi.</p>{/if}
      </article>
    {/if}
  </div>
</section>

<style>
  .document-viewer { min-width: 0; }
  .document-tools, .document-actions, .document-modes { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }
  .document-tools { justify-content: space-between; gap: 12px; margin-bottom: 24px; }
  .document-modes { background: var(--surface); border-radius: 999px; padding: 4px; }
  .document-tools button { min-height: 38px; padding: 8px 14px; border: 0; border-radius: 999px; background: transparent; color: var(--muted); font-size: .8125rem; }
  .document-tools button[aria-pressed="true"] { color: var(--accent-ink, var(--accent)); background: var(--pale, var(--surface-2)); }
  .document-tools a { font-size: .8125rem; padding: 8px; }
  .document-source { max-height: 65dvh; overflow: auto; padding: 20px; margin: 0; background: var(--surface); color: var(--ink); border-radius: 16px; font: .875rem/1.75 ui-monospace, SFMono-Regular, Consolas, monospace; white-space: pre; tab-size: 2; }
  .document-source.wrap { white-space: pre-wrap; overflow-wrap: anywhere; }
  .document-viewer :global(.prose) { border: 0; padding: 0; width: 100%; max-width: 100%; font-size: 1rem; line-height: 1.75; }
  .document-viewer :global(.prose h1) { font-size: 1.65rem; }
  .document-viewer :global(.prose h2) { font-size: 1.3rem; margin-top: 2em; }
  .document-viewer :global(.prose h3) { font-size: 1.125rem; margin-top: 1.75em; }
  .document-viewer :global(.prose :is(h1,h2,h3,h4)) { line-height: 1.35; overflow-wrap: anywhere; }
  .document-viewer :global(.prose pre) { max-width: 100%; overflow-x: auto; white-space: pre; overflow-wrap: normal; padding: 20px; border-radius: 14px; font-size: .8125rem; line-height: 1.75; }
  .document-viewer :global(.prose pre code) { padding: 0; background: transparent; font: inherit; }
  .document-viewer :global(.prose :not(pre) > code) { padding: 2px 5px; border-radius: 5px; background: var(--surface); font-size: .875em; }
  .document-viewer :global(.prose table) { width: 100%; margin-block: 20px; font-size: .875rem; }
  .document-viewer :global(.prose :is(th,td)) { padding: 10px 14px; border: 0; border-bottom: 1px solid var(--line); text-align: start; vertical-align: top; min-width: 100px; }
  .document-viewer :global(.prose th) { background: var(--surface); font-weight: 650; }
  .document-viewer :global(.document-frontmatter) { margin-bottom: 28px; padding: 0 16px; border-radius: 14px; background: var(--surface); font-size: .875rem; }
  .document-viewer :global(.document-frontmatter summary) { color: var(--muted); font-weight: 500; }
  .document-viewer :global(.document-frontmatter summary span) { margin-left: 10px; font: .75rem ui-monospace, monospace; }
  .document-viewer :global(.document-frontmatter pre) { margin: 0; padding: 0 0 16px; font-size: .8125rem; }
  @media (max-width: 600px) { .document-tools button { min-height: 44px; padding-inline: 12px; } .document-source { padding: 14px; } }
</style>
