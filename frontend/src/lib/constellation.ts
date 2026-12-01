import type { Connections, Note, NoteReference } from './types.ts';

export function relationGroups(connections?: Connections): { label: string; items: NoteReference[] }[] {
  return [
    { label: 'Terkait dengan', items: connections?.related_to ?? [] },
    { label: 'Menggantikan', items: connections?.supersedes ?? [] },
    { label: 'Dirujuk oleh', items: connections?.referenced_by ?? [] },
    { label: 'Digantikan oleh', items: connections?.superseded_by ?? [] },
  ];
}

export const mapCenter = { x: 140, y: 98 };
export const mapLimit = 8;

export function constellation(connections?: Connections) {
  const refs = new Map<string, NoteReference>();
  for (const { items } of relationGroups(connections)) {
    for (const ref of items) if (!refs.has(ref.id)) refs.set(ref.id, ref);
  }
  const shown = [...refs.values()].slice(0, mapLimit);
  return {
    total: refs.size,
    nodes: shown.map((ref, index) => {
      const angle = -Math.PI / 2 + index * 2 * Math.PI / shown.length;
      return { ref, x: Math.round(mapCenter.x + Math.cos(angle) * 96), y: Math.round(mapCenter.y + Math.sin(angle) * 66) };
    }),
  };
}

export function recentRevisions(latest: Note, history: Note[] | null) {
  // The detail page is newest-first. Fallback to the current note if history is empty.
  return (history?.length ? history : [latest]).slice(0, 3);
}
