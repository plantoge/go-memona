import type { Category } from './types';

export function categoryTree(categories: Category[]) {
  const byID = new Map(categories.map(category => [category.id, category]));
  const children = new Map<string, Category[]>();
  for (const category of categories) {
    const parent = category.parent_id ?? '';
    const siblings = children.get(parent) ?? [];
    siblings.push(category);
    children.set(parent, siblings);
  }

  function descendants(parent = ''): Category[] {
    return (children.get(parent) ?? []).flatMap(child => [child, ...descendants(child.id)]);
  }

  function ancestors(id: string): Category[] {
    const branch: Category[] = [];
    for (let category = byID.get(id); category; category = byID.get(category.parent_id ?? '')) {
      branch.push(category);
    }
    return branch.reverse();
  }

  function path(id: string): string {
    return ancestors(id).map(category => category.name).join(' › ');
  }

  return { byID, children, descendants, ancestors, path };
}
