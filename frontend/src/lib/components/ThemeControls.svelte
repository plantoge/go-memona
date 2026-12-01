<script lang="ts">
  import { onMount } from 'svelte';
  import { applyTheme, preferredThemeMode, resolveTheme, type ThemeMode } from '../theme';
  import { slidingPill } from '../sliding-pill';
  import Icon from './Icon.svelte';

  let { fallback = 'dark' }: { fallback?: ThemeMode } = $props();
  const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const choices = [{ mode: 'system', icon: 'system', label: 'Ikuti tema sistem', name: 'sistem' }, { mode: 'light', icon: 'sun', label: 'Mode terang', name: 'terang' }, { mode: 'dark', icon: 'moon', label: 'Mode gelap', name: 'gelap' }] as const;
  let mode = $state<ThemeMode>(preferredThemeMode('dark'));
  const index = $derived(choices.findIndex(choice => choice.mode === mode));
  const next = $derived(choices[(index + 1) % choices.length]);
  let active: ViewTransition | undefined;

  function render() {
    const theme = resolveTheme(mode, systemTheme.matches);
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
  }
  onMount(() => {
    mode = preferredThemeMode(fallback);
    render();
    systemTheme.addEventListener('change', render);
    return () => systemTheme.removeEventListener('change', render);
  });

  function change(nextMode: ThemeMode, origin: HTMLElement) {
    const root = document.documentElement;
    active?.skipTransition();
    active = undefined;
    root.classList.remove('ganti-tema');
    mode = nextMode;
    const save = () => { applyTheme(nextMode); render(); };
    if (!document.startViewTransition || reducedMotion.matches || resolveTheme(nextMode, systemTheme.matches) === root.dataset.theme) { save(); return; }
    const rect = origin.getBoundingClientRect(), x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    root.classList.add('ganti-tema');
    const transition = document.startViewTransition(() => { if (active === transition) save(); });
    active = transition;
    void transition.ready.then(() => {
      if (active === transition) root.animate(
        { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 480, easing: 'cubic-bezier(.16, 1, .3, 1)', pseudoElement: '::view-transition-new(root)' });
    }).catch(() => {});
    const finish = () => { if (active === transition) { active = undefined; root.classList.remove('ganti-tema'); } };
    void transition.finished.then(finish, finish);
  }
</script>

<div class="admin-themes slider" role="group" aria-label="Tema tampilan" use:slidingPill>
  {#each choices as choice (choice.mode)}
    <button type="button" title={choice.label} aria-label={choice.label} aria-pressed={mode === choice.mode} onclick={event => change(choice.mode, event.currentTarget)}><Icon name={choice.icon} /></button>
  {/each}
</div>
<button type="button" class="admin-theme-cycle" title={`Ganti ke tema ${next.name}`} aria-label={`Tema: ${choices[index].name}. Ganti ke ${next.name}`} onclick={event => change(next.mode, event.currentTarget)}>
  {#each choices as choice (choice.mode)}<span class="theme-icon" class:current={choice.mode === mode}><Icon name={choice.icon} /></span>{/each}
</button>
