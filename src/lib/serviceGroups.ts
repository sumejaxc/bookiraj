// Services laid out for a menu: the featured ones first, then each group, then what has no group.
export type Grouped<T> = { key: string; title: string | null; kind: 'featured' | 'group' | 'rest'; items: T[] };

type Item = { name: string; category?: string | null; featured?: boolean };

export function groupServices<T extends Item>(services: T[]): Grouped<T>[] {
  const byName = (a: T, b: T) => a.name.localeCompare(b.name);
  const featured = services.filter((s) => s.featured).sort(byName);
  const named = new Map<string, T[]>();
  const rest: T[] = [];
  for (const s of services) {
    const c = s.category?.trim();
    if (!c) rest.push(s);
    else named.set(c, [...(named.get(c) ?? []), s]);
  }
  const out: Grouped<T>[] = [];
  if (featured.length) out.push({ key: 'featured', title: null, kind: 'featured', items: featured });
  for (const title of [...named.keys()].sort((a, b) => a.localeCompare(b))) {
    out.push({ key: `group:${title}`, title, kind: 'group', items: named.get(title)!.sort(byName) });
  }
  if (rest.length) out.push({ key: 'rest', title: null, kind: 'rest', items: rest.sort(byName) });
  return out;
}

// Headings only help when there is something to tell apart.
export const needsHeadings = <T,>(groups: Grouped<T>[]) => groups.some((g) => g.kind !== 'rest');
