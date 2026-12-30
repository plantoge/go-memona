import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compile } from 'svelte/compiler';
const source = (file: string) => readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8');
// Structural regression checks; CRUD interactions are also checked with a synthetic browser fixture.
test('category CRUD is inline in both memory lists, not a separate navigation destination', () => {
  const notes = source('lib/components/Notes.svelte');
  assert.doesNotMatch(notes, /collection-category-manager/);
  assert.match(notes, /<Categories/);
  assert.match(notes, /action === 'delete' && kind === id/);
  for (const file of ['App.svelte','UserApp.svelte']) {
    assert.doesNotMatch(source(file), /view === 'categories'|switchView\('categories'\)|name: 'categories'/);
  }
  assert.match(source('UserApp.svelte'), /<WorkspaceCategories/);
});
test('inline categories provide guarded CRUD, status feedback and protected Hub', () => {
  const component = source('lib/components/Categories.svelte');
  assert.match(component, /{#if open}<MemoryModal/);
  assert.match(component, /title="Kelola jenis"[^\n]*\blarge\b/);
  assert.match(component, /isDirty={dirty}/);
  assert.match(component, /target !== hub/);
  assert.match(component, /editing === 'delete'/);
  assert.match(component, /aria-label={`Aksi untuk \$\{category.name\}`}/);
  assert.doesNotMatch(component, /class="details"/);
  assert.match(component, /role="status"/);
  assert.match(component, /if \(locked\) return false/);
  assert.equal(compile(component,{generate:'client'}).warnings.length,0);
});
test('add category sits in the filter bar and opens an associated modal without selecting a filter', () => {
  for (const file of ['lib/components/Notes.svelte', 'lib/components/WorkspaceCategories.svelte']) {
    const component = source(file);
    assert.match(component, /class="category-filter-bar"/);
    assert.match(component, /class="category-add" aria-haspopup="dialog" aria-expanded=.*aria-controls=/);
    assert.match(component, />\+ Tambah jenis<\/button>/);
    assert.match(component, /<Categories[^>]*bind:open/);
    assert.equal(compile(component,{generate:'client'}).warnings.length,0);
  }
});
test('global memory clear is admin-only in storage, not in the memory collection header', () => {
  assert.doesNotMatch(source('lib/components/Categories.svelte'), /onclear|notes-clear/);
  assert.doesNotMatch(source('UserApp.svelte'), /ClearMemories/);
  assert.match(source('App.svelte'), /view === 'storage'[\s\S]*?<ClearMemories/);
  const app = source('App.svelte');
  assert.equal((app.match(/<ClearMemories\b/g) || []).length, 1);
  assert.doesNotMatch(app.slice(app.indexOf('<header class="admin-page-heading"'), app.indexOf('</header>', app.indexOf('<header class="admin-page-heading"'))), /ClearMemories/);
  assert.match(source('lib/components/ClearMemories.svelte'), /acknowledged && confirmation === 'KOSONGKAN SEMUA MEMORI'/);
});
