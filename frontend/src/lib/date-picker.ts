const pad = (n: number) => String(n).padStart(2, '0');

export function formatISO(day: Date): string {
  return `${String(day.getFullYear()).padStart(4, '0')}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;
}

export function parseISO(value: string | undefined): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || '');
  if (!match || +match[1] < 100) return null;
  const day = new Date(+match[1], +match[2] - 1, +match[3]);
  return formatISO(day) === value ? day : null;
}

// Typed input follows the Indonesian day/month/year order, e.g. 31/12/2026 or 1-2-2026.
export function parseTyped(value: string): Date | null {
  const match = /^(\d{1,2})([/.-])(\d{1,2})\2(\d{4})$/.exec(value.trim());
  return match ? parseISO(`${match[4]}-${pad(+match[3])}-${pad(+match[1])}`) : null;
}

export function addMonths(day: Date, months: number): Date {
  const next = new Date(day.getFullYear(), day.getMonth() + months, 1);
  next.setDate(Math.min(day.getDate(), new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate()));
  return next;
}

// 0 = Sunday, 1 = Monday. Falls back to Monday, the Indonesian convention, when Intl lacks week data.
export function weekStart(lang: string): number {
  try {
    const locale = new Intl.Locale(lang) as Intl.Locale & { getWeekInfo?: () => { firstDay: number }; weekInfo?: { firstDay: number } };
    const info = locale.getWeekInfo?.() || locale.weekInfo;
    if (info) return info.firstDay % 7;
  } catch { /* Invalid or unsupported locale. */ }
  return 1;
}
