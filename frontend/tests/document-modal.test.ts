import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compile } from 'svelte/compiler';

const source = (name: string) => readFileSync(new URL(`../src/${name}`, import.meta.url), 'utf8');
test('modify opens a large guarded document modal instead of an inline metadata form', () => {
  const detail = source('lib/components/NoteDetail.svelte');
  assert.match(detail, /<MemoryModal large title="Modifikasi memori"/);
  assert.match(detail, /isDirty=\{editorDirty\}/);
  assert.match(detail, /<DocumentEditor note=\{editorNote\}/);
  assert.doesNotMatch(detail, /<NoteEditor/);
  assert.match(detail, /aria-haspopup="dialog"[^>]*onclick=\{editFullContent\}>Modifikasi/);
  assert.match(detail, /editorNote = \{ \.\.\.snapshot\.note, content \}/);
  assert.match(detail, /requestID === editRequest && editingContent && detail === snapshot/);
  assert.match(detail, /detail\.note\.revision !== editorNote\.revision/);
  assert.doesNotMatch(detail, /snapshot\.note\.content\s*=/);
});
test('document editor keeps raw Markdown, revision input, failure state and unsaved guards', () => {
  const editor = source('lib/components/DocumentEditor.svelte');
  assert.match(editor, /initialNoteInput\(note\)/);
  assert.match(editor, /noteEditorErrors\(input\)/);
  assert.match(editor, /onsubmit\(noteEditorInput\(input\)\)/);
  assert.match(editor, /<MarkdownEditor[^>]*bind:value=\{input.content\} documentMode/);
  assert.match(editor, /window.addEventListener\('beforeunload', protect\)/);
  assert.match(editor, /\$effect\(\(\) => ondirty\(dirty\)\)/);
  assert.match(editor, /disabled=\{busy \|\| !dirty\}/);
  assert.match(editor, /input.status = event.currentTarget.value; if \(input.status !== 'verified' && input.verified_at !== undefined\) input.verified_at = ''/);
  assert.match(editor, /onduplicates\(noteEditorInput\(input\), note.id\)/);
  assert.match(editor, /snapshot === currentText/);
  assert.doesNotMatch(editor, /localStorage|contenteditable|\{@html/);
  assert.match(source('App.svelte'), /contentFirst=\{view === 'graph'\} loading=\{detailLoading\} saving=\{detailSaving \|\| contentSaving\}/);
});
test('document modal components compile without accessibility warnings', () => {
  for (const file of ['DocumentEditor', 'MemoryModal', 'MarkdownEditor', 'NoteDetail']) {
    assert.equal(compile(source(`lib/components/${file}.svelte`), { filename: `${file}.svelte`, generate: 'client' }).warnings.length, 0, file);
  }
});
