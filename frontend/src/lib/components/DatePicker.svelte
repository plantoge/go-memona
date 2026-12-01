<script lang="ts">
  import { tick } from 'svelte';
  import Icon from './Icon.svelte';
  import { addMonths, formatISO, parseISO, parseTyped, weekStart } from '../date-picker';

  let { label, value = $bindable(''), id = undefined, describedby = undefined, min = '', max = '' }: {
    label: string; value?: string; id?: string; describedby?: string; min?: string; max?: string;
  } = $props();
  const uid = $props.id();
  const inputID = $derived(id || `${uid}-input`);
  const popoverID = `${uid}-calendar`;
  const anchor = `--date-${uid}`;
  const lang = document.documentElement.lang || 'id';
  const firstDay = weekStart(lang);
  const format = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(lang, options);
  const shortFormat = format({ day: '2-digit', month: '2-digit', year: 'numeric' });
  const longFormat = format({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const monthFormat = format({ month: 'long', year: 'numeric' });
  const weekdays = Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 7 + (firstDay + i) % 7))
    .map(day => ({ short: format({ weekday: 'short' }).format(day), long: format({ weekday: 'long' }).format(day) }));
  const invalidMessage = 'Tanggal belum valid. Gunakan format hh/bb/tttt.';

  let field = $state<HTMLInputElement>();
  let trigger = $state<HTMLButtonElement>();
  let calendar = $state<HTMLDivElement>();
  let grid = $state<HTMLTableSectionElement>();
  let text = $state('');
  let invalid = $state(false);
  let open = $state(false);
  let focusDate = $state(new Date());
  const selected = $derived(parseISO(value));
  const minDate = $derived(parseISO(min));
  const maxDate = $derived(parseISO(max));
  const allowed = (day: Date) => (!minDate || day >= minDate) && (!maxDate || day <= maxDate);
  const days = $derived.by(() => {
    const year = focusDate.getFullYear(), month = focusDate.getMonth();
    const offset = (new Date(year, month, 1).getDay() - firstDay + 7) % 7;
    return Array.from({ length: 42 }, (_, i) => new Date(year, month, 1 - offset + i));
  });
  const weeks = $derived(Array.from({ length: 6 }, (_, i) => days.slice(i * 7, i * 7 + 7)));
  const today = formatISO(new Date());

  // Last value this component wrote; outside changes (e.g. a form reset) refresh the typed text.
  let synced = '';
  $effect(() => {
    const next = value;
    if (next === synced) return;
    synced = next;
    const day = parseISO(next);
    text = day ? shortFormat.format(day) : '';
    invalid = false;
    field?.setCustomValidity('');
  });

  function store(next: string) { synced = next; value = next; }
  function commit(day: Date | null) {
    text = day ? shortFormat.format(day) : '';
    store(day ? formatISO(day) : '');
    invalid = false;
    field?.setCustomValidity('');
  }
  // While typing, keep the bound ISO value current without reformatting the text under the caret.
  function check(finished: boolean) {
    const raw = text.trim();
    const day = raw ? parseTyped(raw) : null;
    if (!raw || (day && allowed(day))) {
      field?.setCustomValidity('');
      invalid = false;
      if (finished) commit(day); else store(day ? formatISO(day) : '');
      return;
    }
    store('');
    field?.setCustomValidity(invalidMessage);
    if (finished) invalid = true;
  }
  function animateMonth(direction: number) {
    if (!direction || !grid || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    grid.animate([{ opacity: 0, transform: `translateX(${direction * 16}px)` }, { opacity: 1, transform: 'none' }], { duration: 280, easing: 'cubic-bezier(.16, 1, .3, 1)' });
  }
  async function moveTo(day: Date, focus = true) {
    const changed = day.getMonth() !== focusDate.getMonth() || day.getFullYear() !== focusDate.getFullYear();
    const direction = Math.sign(day.getTime() - focusDate.getTime());
    focusDate = day;
    await tick();
    if (changed) animateMonth(direction);
    if (focus) grid?.querySelector<HTMLButtonElement>(`[data-iso="${formatISO(day)}"]`)?.focus();
  }
  async function toggled(event: ToggleEvent) {
    open = event.newState === 'open';
    if (!open) return;
    const now = new Date();
    focusDate = selected || (allowed(now) ? now : minDate || maxDate || now);
    await tick();
    grid?.querySelector<HTMLButtonElement>('[tabindex="0"]')?.focus();
  }
  function choose(day: Date) {
    if (!allowed(day)) return;
    commit(day);
    calendar?.hidePopover();
    trigger?.focus();
  }
  function keydown(event: KeyboardEvent) {
    const position = (focusDate.getDay() - firstDay + 7) % 7;
    const step: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7, Home: -position, End: 6 - position };
    let next: Date | null = null;
    if (event.key in step) next = new Date(focusDate.getFullYear(), focusDate.getMonth(), focusDate.getDate() + step[event.key]);
    else if (event.key === 'PageUp' || event.key === 'PageDown') next = addMonths(focusDate, (event.key === 'PageUp' ? -1 : 1) * (event.shiftKey ? 12 : 1));
    if (!next) return;
    event.preventDefault();
    void moveTo(next);
  }
</script>

<div class="field tanggal">
  <label for={inputID}>{label}</label>
  <div class="tanggal-kolom" style:anchor-name={anchor}>
    <input id={inputID} bind:this={field} value={text} type="text" placeholder="hh/bb/tttt" autocomplete="off"
      aria-invalid={invalid ? true : undefined} aria-describedby={[`${uid}-format`, invalid ? `${uid}-error` : '', describedby || ''].filter(Boolean).join(' ')}
      oninput={event => { text = event.currentTarget.value; check(false); }} onblur={() => check(true)} oninvalid={() => check(true)}>
    <button type="button" class="tanggal-tombol" bind:this={trigger} popovertarget={popoverID} aria-haspopup="dialog" aria-expanded={open} aria-label={`Buka kalender: ${label}`} title="Buka kalender"><Icon name="calendar" /></button>
  </div>
  <span id={`${uid}-format`} class="sr-only">Format hari/bulan/tahun, contoh 31/12/2026.</span>
  {#if invalid}<p id={`${uid}-error`} class="inline-error tanggal-galat">{invalidMessage}</p>{/if}
  <div class="kalender" id={popoverID} popover="auto" role="dialog" aria-label={`Pilih tanggal: ${label}`} style:position-anchor={anchor} bind:this={calendar} ontoggle={toggled}>
    <div class="kal-kepala">
      <button type="button" aria-label="Bulan sebelumnya" title="Bulan sebelumnya" onclick={() => moveTo(addMonths(focusDate, -1), false)}><Icon name="chevron" /></button>
      <h2 class="kal-judul" aria-live="polite">{monthFormat.format(focusDate)}</h2>
      <button type="button" aria-label="Bulan berikutnya" title="Bulan berikutnya" onclick={() => moveTo(addMonths(focusDate, 1), false)}><Icon name="chevron-right" /></button>
    </div>
    {#if open}
      <table role="grid" aria-label={monthFormat.format(focusDate)}>
        <thead><tr>{#each weekdays as day (day.long)}<th scope="col" abbr={day.long}>{day.short}</th>{/each}</tr></thead>
        <tbody bind:this={grid}>
          {#each weeks as week, row (row)}
            <tr>
              {#each week as day (formatISO(day))}
                {@const key = formatISO(day)}
                <td aria-selected={value === key}>
                  <button type="button" data-iso={key} class:luar={day.getMonth() !== focusDate.getMonth()} tabindex={key === formatISO(focusDate) ? 0 : -1}
                    aria-label={longFormat.format(day)} aria-current={key === today ? 'date' : undefined} aria-disabled={allowed(day) ? undefined : true}
                    onkeydown={keydown} onclick={() => choose(day)}>{day.getDate()}</button>
                </td>
              {/each}
            </tr>
          {/each}
        </tbody>
      </table>
    {/if}
    <div class="kal-kaki">
      <button type="button" onclick={() => { commit(null); calendar?.hidePopover(); field?.focus(); }}>Hapus</button>
      <button type="button" disabled={!allowed(new Date())} onclick={() => choose(new Date())}>Hari ini</button>
    </div>
  </div>
</div>
