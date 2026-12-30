import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compile } from 'svelte/compiler';

// Compile/contract regressions, NOT browser/DOM/visual interaction coverage.
const source = (name:string) => readFileSync(new URL(`../src/${name}`,import.meta.url),'utf8');
test('graph wiring opens existing authenticated detail and suspends its background renderer', () => {
  const app = source('App.svelte');
  assert.match(app,/suspended=\{detailOpen\}/);
  assert.match(app,/contentFirst=\{view === 'graph'\}/);
  assert.match(app,/class:graph-workspace=\{view === 'graph'\}/);
});
test('graph-first detail has exclusive content-first and standard safe-rendered branches', () => {
  const detail = source('lib/components/NoteDetail.svelte');
  assert.match(detail, /\{#if contentFirst\}\{@render article\(detail\.html\)\}\{\/if\}\s+\{@render metadata\(detail\.note\)\}\s+\{#if !contentFirst\}\{@render article\(detail\.html\)\}/);
  assert.doesNotMatch(detail, /\{@render article\([^)]*\.content\)|\{@html\s+(?:note\.content|detail\.note\.content)/);
  assert.match(detail, /<NoteBody content=\{detail\.note\.content\} \{html\}/);
  const body = source('lib/components/NoteBody.svelte');
  assert.equal(Array.from(body.matchAll(/\{@html html\}/g)).length, 1);
  assert.doesNotMatch(body, /\{@html\s+content\}/);
  const compiled = compile(detail,{filename:'NoteDetail.svelte',generate:'client'});
  assert.equal(compiled.warnings.length,0);
});
test('graph-first surface has compact controls and opens note content without an explorer', () => {
  const graph = source('lib/components/KnowledgeGraph.svelte');
  assert.match(graph,/onselect=\{open\}/);
  assert.match(graph,/inactive=\{suspended\|\|covered\}/);
  assert.match(graph,/\{#if selected\}\s*<aside class="inspector"/);
  assert.match(graph,/onopen\(selected!\.id\)/);
  assert.doesNotMatch(graph,/ocean-depths|<OceanCanvas/);
  for (const label of ['Perkecil','Perbesar','Reset tampilan graph']) assert.ok(graph.includes(`aria-label="${label}"`));
  assert.match(graph,/aria-pressed=\{paused\}/);
  assert.match(graph,/name=\{paused \? 'play' : 'pause'\}/);
  assert.doesNotMatch(graph,/Penjelajah daftar/);
  assert.match(graph,/onkeydown=\{key\}/);
  const compiled = compile(graph,{filename:'KnowledgeGraph.svelte',generate:'client'});
  assert.equal(compiled.warnings.length,0);
});
test('canvas fallback remains operable without restoring a permanent explorer', () => {
  const canvas = source('lib/components/ThreeGraphCanvas.svelte');
  assert.match(canvas,/\{#if failed\}/);
  assert.match(canvas,/<select[^>]*onchange=/);
  assert.match(canvas,/onopen\(event.currentTarget.value\)/);
  assert.doesNotMatch(canvas,/Penjelajah daftar/);
  const compiled = compile(canvas,{filename:'ThreeGraphCanvas.svelte',generate:'client'});
  assert.equal(compiled.warnings.length,0);
});
