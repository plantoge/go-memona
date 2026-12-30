import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compile } from 'svelte/compiler';
const source = (file: string) => readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8');
test('memory clear requires exact phrase and acknowledgment, blocks duplicate submit and retains failures', () => {
  const component = source('lib/components/ClearMemories.svelte');
  assert.match(component, /acknowledged && confirmation === 'KOSONGKAN SEMUA MEMORI'/);
  assert.match(component, /if \(locked \|\| !ready\) return/);
  assert.match(component, /busy={locked} isDirty={false}/);
  assert.match(component, /semua proyek dan workspace/);
  assert.match(component, /Filter atau pilihan catatan.*tidak membatasi/);
  assert.match(component, /if \(await onclear\(confirmation\)\) reset\(\)/);
  assert.doesNotMatch(component, /window.confirm|fetch\(/);
  assert.equal(compile(component,{generate:'client'}).warnings.length,0);
});
test('admin clear invalidates pending list loads and clears detail and graph without touching categories', () => {
  const app = source('App.svelte');
  const handler = app.slice(app.indexOf('async function clearMemories'),app.indexOf('async function moveCategories'));
  assert.match(handler, /if \(navLocked \|\| confirmation !== 'KOSONGKAN SEMUA MEMORI'\) return false/);
  assert.match(handler, /api.request\('\/api\/notes-clear', 'POST', { confirmation }\)/);
  assert.match(handler, /requestID\+\+/);
  assert.match(handler, /closeDetail\(\); notes = \[\]; graph = EMPTY_GRAPH; storage = null/);
  assert.doesNotMatch(handler, /categories =|api\/keys/);
});
