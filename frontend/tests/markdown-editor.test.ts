import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compile } from 'svelte/compiler';
import { insertMarkdown } from '../src/lib/markdown-editor.ts';

test('Markdown toolbar preserves text outside the selected range', () => {
  assert.deepEqual(insertMarkdown('awal kata akhir', 5, 9, 'bold'), { value: 'awal **kata** akhir', selectionStart: 7, selectionEnd: 11 });
  assert.deepEqual(insertMarkdown('awal\nbaris\nakhir', 5, 10, 'heading'), { value: 'awal\n## baris\nakhir', selectionStart: 8, selectionEnd: 13 });
  assert.equal(insertMarkdown('satu\ndua', 0, 8, 'list').value, '- satu\n- dua');
  assert.equal(insertMarkdown('é漢🙂', 0, 4, 'code').value, '```\né漢🙂\n```\n');
  assert.equal(insertMarkdown('', 0, 0, 'bold').value, '**teks tebal**');
  assert.equal(insertMarkdown('\nbody', 0, 0, 'heading').value, '## \nbody');
  assert.equal(insertMarkdown('before after', 7, 7, 'code').value, 'before \n```\nkode\n```\nafter');
});

test('viewer and editor compile accessibly; source uses escaped text, never HTML', () => {
  for (const name of ['NoteBody', 'MarkdownEditor', 'NoteEditor']) {
    const source = readFileSync(new URL(`../src/lib/components/${name}.svelte`, import.meta.url), 'utf8');
    assert.deepEqual(compile(source, { generate: 'client' }).warnings, []);
    if (name === 'NoteBody') {
      assert.ok(source.includes('Sumber Markdown'));
      assert.ok(source.includes("{content || '(Tanpa isi)'}"));
      assert.ok(!source.includes('{@html content}'));
      assert.ok(source.includes('aria-pressed={source}'));
    }
  }
});
