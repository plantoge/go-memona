import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compile } from 'svelte/compiler';
const source = (file: string) => readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8');
test('storage inventory is read-only and distinguishes partial, empty, loading and errors', () => {
  const component = source('lib/components/StorageFiles.svelte');
  for (const text of ['Root data', 'Direktori semua catatan', 'report.complete', 'report.next_cursor', 'role="alert"', 'role="status"', 'hasPrevious']) assert.ok(component.includes(text));
  assert.doesNotMatch(component, /fetch\(|innerHTML|@html|type="submit"/);
  assert.equal(compile(component, {generate: 'client'}).warnings.length, 0);
});
test('inventory is below admin clear, resets after clear and ignores stale responses', () => {
  const app = source('App.svelte');
  assert.match(app, /<ClearMemories[^>]+\/>\s*<StorageFiles/);
  assert.match(app, /if \(id !== filesRequestID\) return/);
  assert.match(app, /filesRequestID\+\+; storageFiles = null/);
  assert.doesNotMatch(source('UserApp.svelte'), /storage-files|StorageFiles/);
});
