import { describe, it, expect } from 'vitest';
import { buildKeyMap, usagesForKey, keyForUsage, usageIndex } from './index.js';
import type { Usage } from '../scanner/index.js';

const u = (key: string, file = 'a.ts', line = 1): Usage => ({ key, file, line, column: 1, wrapper: 't' });

describe('buildKeyMap', () => {
  it('indexes key -> usages and usage -> key', () => {
    const usages = [u('a', 'a.ts', 1), u('b', 'a.ts', 2), u('a', 'b.ts', 3)];
    const map = buildKeyMap(usages);
    expect(map.keys).toEqual(['a', 'b']);
    expect(map.byKey.get('a')).toHaveLength(2);
    expect(map.byKey.get('b')).toHaveLength(1);
    expect(map.byUsage.get(0)).toBe('a');
    expect(map.byUsage.get(2)).toBe('a');
    expect(usagesForKey(map, 'a')).toHaveLength(2);
    expect(keyForUsage(map, 1)).toBe('b');
    expect(usageIndex(map, usages[2])).toBe(2);
  });

  it('handles empty input', () => {
    const map = buildKeyMap([]);
    expect(map.keys).toEqual([]);
    expect(map.byKey.size).toBe(0);
    expect(usagesForKey(map, 'x')).toEqual([]);
    expect(keyForUsage(map, 0)).toBeUndefined();
  });

  it('preserves first-seen key order', () => {
    const map = buildKeyMap([u('z'), u('a'), u('z'), u('m')]);
    expect(map.keys).toEqual(['z', 'a', 'm']);
  });
});
