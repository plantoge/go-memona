import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compile } from 'svelte/compiler';
import { noteEditorErrors } from '../src/lib/note-editor.ts';
const source = (file: string) => readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8');
test('memory modal uses native focus containment, guarded close and focus restoration', () => {
  const modal = source('lib/components/MemoryModal.svelte');
  assert.match(modal, /dialog.showModal\(\)/);
  assert.match(modal, /if \(busy\) return/);
  assert.match(modal, /if \(dirty\) \{ closing = true;/);
  assert.match(modal, /Lanjut menulis/);
  assert.match(modal, /previous.focus\(\)/);
  assert.match(modal, /document.addEventListener\('keydown', keydown, true\)/);
  assert.match(modal, /aria-labelledby=/);
  assert.equal(compile(modal, {generate:'client'}).warnings.length, 0);
  for (const file of ['App.svelte', 'UserApp.svelte']) assert.match(source(file), /<MemoryModal/);
});
test('Markdown stores full content above the former byte limit', () => {
  const input = {project:'demo',kind:'hub',title:'Test',source:'',status:'unverified',content:'a'.repeat(65536)};
  assert.equal(noteEditorErrors(input).content, undefined);
  assert.equal(noteEditorErrors({...input,content:input.content+'a'}).content,undefined);
  assert.equal(noteEditorErrors({...input,content:'é'.repeat(32768)}).content, undefined);
  assert.equal(noteEditorErrors({...input,content:'é'.repeat(1024*1024)}).content,undefined);
});
