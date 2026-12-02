import type { Usage } from '../scanner/index.js';

export interface KeyMap {
  /** original usages array (same order) */
  usages: Usage[];
  /** key -> all usages (same order as in usages) */
  byKey: Map<string, Usage[]>;
  /** usage index -> key */
  byUsage: Map<number, string>;
  /** all keys in first-seen order */
  keys: string[];
}

export function buildKeyMap(usages: Usage[]): KeyMap {
  const byKey = new Map<string, Usage[]>();
  const byUsage = new Map<number, string>();
  const keys: string[] = [];
  const seen = new Set<string>();
  usages.forEach((u, i) => {
    byUsage.set(i, u.key);
    let arr = byKey.get(u.key);
    if (!arr) {
      arr = [];
      byKey.set(u.key, arr);
      if (!seen.has(u.key)) { seen.add(u.key); keys.push(u.key); }
    }
    arr.push(u);
  });
  return { usages, byKey, byUsage, keys };
}

export function usagesForKey(map: KeyMap, key: string): Usage[] {
  return map.byKey.get(key) ?? [];
}

export function keyForUsage(map: KeyMap, usageIndex: number): string | undefined {
  return map.byUsage.get(usageIndex);
}

export function usageIndex(map: KeyMap, usage: Usage): number | undefined {
  return map.usages.indexOf(usage);
}
