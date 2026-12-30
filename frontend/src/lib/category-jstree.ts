/// <reference types="jstree" />

import $ from 'jquery';
import 'jstree';
import type { categoryTree } from './category-tree';

type Tree = ReturnType<typeof categoryTree>;
type Node = { id: string; data?: { categoryID: string } };
type Drag = { data: { origin: JSTree; nodes: string[] }; helper: JQuery };

export function mountCategoryTree(element: HTMLDivElement, editor: HTMLElement, parking: HTMLElement, options: {
  uid: string;
  initialTree: Tree;
  active: () => string | null;
  disabled: () => boolean;
  onaction: (id: string) => void;
  oncollapse: (id: string) => void;
  canMove: (id: string, parentID: string) => boolean;
  onmove: (id: string, parentID: string) => void;
  ondrag: (dragging: boolean) => void;
}) {
  const { uid } = options;
  const root = $.jstree!.root;
  const host = $(element);
  const events = `.vakata.memonaCategoryTree`;
  const dialog = element.closest('dialog')!;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const nodeID = (id: string) => `${uid}-node-${id}`;
  const categoryID = (node: Node) => node.data?.categoryID ?? '';
  const collapsed = new Set<string>();
  let snapshot = options.initialTree;
  let instance: JSTree;
  let dragging = false;

  function data() {
    return snapshot.descendants().map(category => ({
      id: nodeID(category.id),
      parent: category.parent_id ? nodeID(category.parent_id) : root,
      text: category.name,
      data: { categoryID: category.id },
      li_attr: { 'data-category-id': category.id },
      state: { opened: !collapsed.has(category.id) },
    }));
  }

  function icon(name: string) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const use = document.createElementNS(svg.namespaceURI, 'use');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    use.setAttribute('href', `#${uid}-symbol-${name}`);
    svg.append(use);
    return svg;
  }

  function sync() {
    const active = options.active();
    const disabled = options.disabled();
    let destination: HTMLElement = parking;
    for (const button of element.querySelectorAll<HTMLButtonElement>('.row-action')) {
      const row = button.parentElement!;
      const selected = row.dataset.categoryId === active;
      row.classList.toggle('editing-row', selected);
      button.disabled = disabled;
      button.setAttribute('aria-expanded', String(selected));
      if (selected) {
        destination = row;
        button.setAttribute('aria-controls', editor.id);
      } else {
        button.removeAttribute('aria-controls');
      }
    }
    if (editor.parentElement !== destination) {
      destination.insertBefore(editor, destination.querySelector(':scope > .jstree-children'));
    }
  }

  function decorate() {
    for (const row of element.querySelectorAll<HTMLElement>('.jstree-node[data-category-id]')) {
      const anchor = row.querySelector<HTMLElement>(':scope > .jstree-anchor')!;
      if (anchor.classList.contains('category-label')) continue;
      const id = row.dataset.categoryId!;
      const name = snapshot.byID.get(id)!.name;
      const label = document.createElement('span');
      label.textContent = name;
      anchor.classList.add('category-label');
      anchor.replaceChildren(icon(id === 'hub' ? 'hub' : 'folder'), label);
      if (id === 'hub') {
        const badge = document.createElement('span');
        badge.className = 'badge neutral';
        badge.textContent = 'Bawaan';
        anchor.append(badge);
        continue;
      }
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'row-action';
      button.id = `${uid}-action-${id}`;
      button.setAttribute('aria-label', `Aksi ${name}`);
      button.append(icon('more'));
      button.addEventListener('click', () => options.onaction(id));
      button.addEventListener('keypress', event => event.stopPropagation());
      anchor.after(button);
    }
    sync();
  }

  function guardTree(event: Event) {
    if (!options.disabled() || !(event.target instanceof Element)) return;
    if (event instanceof KeyboardEvent && event.key === 'Tab') return;
    if (event.target.closest('.jstree-anchor, .jstree-ocl')) {
      event.preventDefault();
      event.stopPropagation();
    }
  }

  function stopDrag() {
    if (!dragging) return;
    dragging = false;
    element.classList.remove('root-drop');
    options.ondrag(false);
  }

  // The dialog is in the browser's top layer. Draw jsTree's drag UI inside it,
  // translating the document-relative coordinates to the dialog's origin.
  $(document).on(`dnd_start${events}`, (_event, drag: Drag) => {
    if (drag.data.origin !== instance) return;
    dragging = true;
    options.ondrag(true);
    const node: Node = instance.get_node(drag.data.nodes[0]);
    element.classList.toggle('root-drop', options.canMove(categoryID(node), ''));
    queueMicrotask(() => {
      if (!dragging || !dialog.open) return;
      const bounds = dialog.getBoundingClientRect();
      const offset = `${-bounds.left - window.scrollX - dialog.clientLeft}px ${-bounds.top - window.scrollY - dialog.clientTop}px`;
      const marker = document.getElementById('jstree-marker');
      for (const overlay of [drag.helper[0], marker]) {
        if (!(overlay instanceof HTMLElement)) continue;
        overlay.style.translate = offset;
        dialog.append(overlay);
      }
    });
  }).on(`dnd_stop${events}`, stopDrag)
    .on('keyup.memonaCategoryTree', event => { if (event.key === 'Escape') stopDrag(); });

  host.on('redraw.jstree open_node.jstree', decorate)
    .on('close_node.jstree', (_event, { node }: { node: Node }) => {
      collapsed.add(categoryID(node));
      options.oncollapse(categoryID(node));
    })
    .on('open_node.jstree', (_event, { node }: { node: Node }) => collapsed.delete(categoryID(node)))
    .jstree({
      plugins: ['dnd'],
      core: {
        data: (_node: Node, respond: (nodes: ReturnType<typeof data>) => void) => respond(data()),
        animation: reducedMotion.matches ? 0 : 150,
        multiple: false,
        force_text: true,
        worker: false,
        themes: { name: 'memona' },
        strings: { 'Loading ...': 'Memuat struktur jenis…' },
        check_callback: (operation: string, node: Node, parent: Node, _position: number, context?: {
          dnd?: boolean; core?: boolean; origin?: JSTree; ref?: Node;
        }) => {
          const id = categoryID(node);
          const target = categoryID(parent);
          if (operation !== 'move_node' || !id || options.disabled() || context?.origin !== instance ||
              categoryID(context.ref ?? parent) === 'hub' || !options.canMove(id, target)) return false;
          if (context.dnd) return true;
          // A committed drop asks the app to save. Refresh only from the
          // resulting category data, so a rejected save leaves the branch in place.
          if (context.core) queueMicrotask(() => options.onmove(id, target));
          return false;
        },
      },
      dnd: {
        copy: false, drag_selection: false, touch: false, inside_pos: 'last',
        is_draggable: (nodes: Node[]) => !options.disabled() && categoryID(nodes[0]) !== 'hub',
        blank_space_drop: true,
      },
    });
  instance = host.jstree(true);
  decorate();

  element.addEventListener('click', guardTree, true);
  element.addEventListener('dblclick', guardTree, true);
  element.addEventListener('keydown', guardTree, true);
  // jsTree handles type-ahead for the tree, not for the controls we place inside it.
  const stopTypeahead = (event: Event) => event.stopPropagation();
  editor.addEventListener('keypress', stopTypeahead);

  return {
    sync,
    refresh(next: Tree) {
      if (snapshot === next) return;
      snapshot = next;
      const focused = editor.contains(document.activeElement) ? document.activeElement as HTMLElement : null;
      parking.append(editor);
      instance.refresh(true, true);
      if (focused?.isConnected) focused.focus();
    },
    reveal(ids: string[]) {
      for (const id of ids) instance.open_node(nodeID(id), undefined, 0);
    },
    destroy() {
      if (dragging) $(document).trigger($.Event('keyup', { key: 'Escape', which: 27 }));
      $(document).off('.memonaCategoryTree');
      element.removeEventListener('click', guardTree, true);
      element.removeEventListener('dblclick', guardTree, true);
      element.removeEventListener('keydown', guardTree, true);
      editor.removeEventListener('keypress', stopTypeahead);
      parking.append(editor);
      instance.destroy();
    },
  };
}
