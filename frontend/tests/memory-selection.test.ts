import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compile } from 'svelte/compiler';

const source = (file: string) => readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8');
// Component contracts; responsive layout and selection are also checked in the browser fixture.
test('shared memory selection counts only visible notes and hides move controls until selection', () => {
  const component = source('lib/components/MemorySelection.svelte');
  assert.match(component, /notes.filter\(n => picked.includes\(n.id\)\)/);
  assert.match(component, /indeterminate=\{selected.length > 0 && !all\}/);
  assert.match(component, /\{#if selected.length\}/);
  assert.match(component, /await onmove\(selected, destination\)/);
  assert.equal(compile(component, {generate:'client'}).warnings.length, 0);
});
test('admin and workspace share aligned checkbox and movement controls', () => {
  for (const file of ['lib/components/Notes.svelte', 'UserApp.svelte']) {
    const component = source(file);
    assert.match(component, /<MemorySelection/);
    assert.match(component, /class="pilihan memory-row-check"/);
    assert.match(component, /class="cek" type="checkbox"/);
  }
});
