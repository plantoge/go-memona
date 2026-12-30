<script lang="ts">
  import { untrack } from 'svelte';
  let { value, label, disabled, onchange, onfocus }: {
    value: string; label: string; disabled: boolean;
    onchange: (text: string) => void; onfocus: () => void;
  } = $props();
  // Keep the user's spaces/caret while typing; the parser trims cell padding.
  let text = $state(untrack(() => value));
</script>

<input {disabled} bind:value={text} aria-label={label} {onfocus} oninput={event => onchange(event.currentTarget.value)} />

<style>
  input { width: 100%; min-width: 160px; min-height: 48px; padding: 12px; border: 0; border-radius: 0; background: transparent; color: var(--ink); font: inherit; text-align: inherit; }
  input:focus-visible { outline: 2px solid var(--accent-ink, var(--accent)); outline-offset: -2px; }
</style>
