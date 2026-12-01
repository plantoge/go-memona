import test from 'node:test';
import assert from 'node:assert/strict';
import { initialTheme, readThemeMode, resolveTheme } from '../src/lib/theme.ts';

test('theme honors saved dark/light preference', () => {
  assert.equal(initialTheme({ getItem: () => 'dark' }, false), 'dark');
  assert.equal(initialTheme({ getItem: () => 'light' }, true), 'light');
});
test('admin defaults to dark but preserves explicit choices and can follow the system', () => {
  assert.equal(readThemeMode(undefined, 'dark'), 'dark');
  assert.equal(readThemeMode({ getItem: () => 'light' }, 'dark'), 'light');
  const mode = readThemeMode({ getItem: () => 'system' }, 'dark');
  assert.equal(resolveTheme(mode, false), 'light');
  assert.equal(resolveTheme(mode, true), 'dark');
});
test('theme falls back to system with invalid/unavailable storage', () => {
  assert.equal(initialTheme(undefined, true), 'dark');
  assert.equal(initialTheme({ getItem: () => 'invalid' }, false), 'light');
  assert.equal(initialTheme({ getItem: () => { throw new Error('blocked'); } }, true), 'dark');
});
