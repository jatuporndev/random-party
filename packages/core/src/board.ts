import type { BoardMap } from './types';

export function reachable(map: BoardMap, from: string, steps: number): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  const walk = (at: string, prev: string | null, left: number, path: string[]) => {
    if (left === 0) {
      if (!out[at]) out[at] = path;
      return;
    }
    const space = map.spaces[at];
    let options = space.links.filter((l) => l !== prev);
    if (options.length === 0) options = space.links;
    for (const next of options) walk(next, at, left - 1, [...path, next]);
  };
  walk(from, null, steps, []);

  if (Object.keys(out).length > 1) delete out[from];
  return out;
}

export function distance(map: BoardMap, from: string, to: string): number {
  if (from === to) return 0;
  const seen = new Set([from]);
  let frontier = [from];
  let d = 0;
  while (frontier.length) {
    d++;
    const next: string[] = [];
    for (const s of frontier) {
      for (const l of map.spaces[s].links) {
        if (l === to) return d;
        if (!seen.has(l)) {
          seen.add(l);
          next.push(l);
        }
      }
    }
    frontier = next;
  }
  return Infinity;
}
