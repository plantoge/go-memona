export type Theme = 'light' | 'dark';
export type ThemeMode = Theme | 'system';
const preferenceKey = 'memona-theme';
export function readThemeMode(storage: Pick<Storage, 'getItem'> | undefined, fallback: ThemeMode): ThemeMode {
  try {
    const saved = storage?.getItem(preferenceKey);
    if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
  } catch { /* Storage can be blocked by browser policy. */ }
  return fallback;
}
export function resolveTheme(mode: ThemeMode, prefersDark: boolean): Theme {
  return mode === 'system' ? (prefersDark ? 'dark' : 'light') : mode;
}
export function initialTheme(storage: Pick<Storage, 'getItem'> | undefined, prefersDark: boolean): Theme {
  return resolveTheme(readThemeMode(storage, 'system'), prefersDark);
}
export function applyTheme(mode: ThemeMode) {
  document.documentElement.dataset.theme = resolveTheme(mode, window.matchMedia('(prefers-color-scheme: dark)').matches);
  try { localStorage.setItem(preferenceKey, mode); } catch { /* In-memory toggle still works. */ }
}
export function preferredThemeMode(fallback: ThemeMode): ThemeMode {
  let storage: Storage | undefined;
  try { storage = localStorage; } catch { /* Private mode / restricted storage. */ }
  return readThemeMode(storage, fallback);
}
export function startTheme(fallback: ThemeMode = 'system'): Theme {
  const theme = resolveTheme(preferredThemeMode(fallback), window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = theme;
  return theme;
}
