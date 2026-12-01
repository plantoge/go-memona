import test from 'node:test';
import assert from 'node:assert/strict';
import { constellation, mapLimit, recentRevisions, relationGroups } from '../src/lib/constellation.ts';
import type { Note, NoteReference } from '../src/lib/types.ts';

const ref = (id: string, project = 'atlas'): NoteReference => ({ id, title: id, project, kind: 'fact', archived: false });

test('the map preserves relation order, skips duplicate IDs, and labels cross-project references', () => {
  const links = { related_to: [ref('a')], supersedes: [ref('b')], referenced_by: [ref('a'), ref('c', 'teras')], superseded_by: [ref('d')], truncated: false };
  const result = constellation(links);
  assert.equal(result.total, 4);
  assert.deepEqual(result.nodes.map(node => node.ref.id), ['a', 'b', 'c', 'd']);
  assert.equal(result.nodes[2].ref.project, 'teras');
  assert.deepEqual(result.nodes.map(({ x, y }) => [x, y]), [[140, 32], [236, 98], [140, 164], [44, 98]]);
  assert.equal(relationGroups(links)[2].items.length, 2);
});

test('empty and capped maps can be distinguished without changing the full relation groups', () => {
  assert.deepEqual(constellation(), { nodes: [], total: 0 });
  const items = Array.from({ length: mapLimit + 2 }, (_, i) => ref(String(i)));
  const links = { related_to: items, supersedes: [], referenced_by: [], superseded_by: [], truncated: false };
  assert.equal(constellation(links).total, items.length);
  assert.equal(constellation(links).nodes.length, mapLimit);
  assert.equal(relationGroups(links)[0].items.length, items.length);
});

test('timeline snapshots at most three revisions from the newest page', () => {
  const note: Note = { ...ref('a'), content: 'Isi', source: 'Sumber', status: 'unverified', author: 'admin', revision: 4, created_at: '', updated_at: '' };
  const history = [4, 3, 2, 1].map(revision => ({ ...note, revision }));
  assert.deepEqual(recentRevisions(note, history).map(value => value.revision), [4, 3, 2]);
  assert.deepEqual(recentRevisions(note, null), [note]);
  assert.equal(history.length, 4);
});
