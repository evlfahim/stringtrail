import { describe, it, expect } from 'vitest';
import { buildStaleReport } from './index.js';
import type { LocaleFile } from '../locale/index.js';
import type { Usage } from '../scanner/index.js';

const locales: LocaleFile[] = [
  { locale: 'en', format: 'json', path: 'en.json', entries: { 'a.b': 'A', 'unused': 'U', 'partial': 'P' } },
  { locale: 'de', format: 'json', path: 'de.json', entries: { 'a.b': 'A-de', 'unused': 'U-de' } },
];

const usages: Usage[] = [
  { key: 'a.b', file: 'src/x.ts', line: 1, column: 1, wrapper: 't' },
  { key: 'ghost', file: 'src/y.ts', line: 2, column: 1, wrapper: 't' },
  { key: 'partial', file: 'src/z.ts', line: 3, column: 1, wrapper: 't' },
];

describe('buildStaleReport', () => {
  it('finds unused keys', () => {
    const r = buildStaleReport(locales, usages);
    expect(r.unusedKeys.map(u => u.key)).toEqual(['unused']);
    expect(r.unusedKeys[0].locales).toEqual(['en', 'de']);
  });

  it('finds dangling references', () => {
    const r = buildStaleReport(locales, usages);
    expect(r.danglingReferences.map(d => d.key)).toEqual(['ghost']);
    expect(r.danglingReferences[0].usage.file).toBe('src/y.ts');
  });

  it('reports missing-in-locale keys', () => {
    const r = buildStaleReport(locales, usages);
    const p = r.missingInLocales.find(m => m.key === 'partial');
    expect(p?.missingIn).toEqual(['de']);
  });

  it('lists healthy keys', () => {
    const r = buildStaleReport(locales, usages);
    expect(r.healthyKeys).toContain('a.b');
    expect(r.healthyKeys).not.toContain('partial');
  });

  it('handles empty inputs', () => {
    const r = buildStaleReport([], []);
    expect(r.unusedKeys).toEqual([]);
    expect(r.danglingReferences).toEqual([]);
    expect(r.totalKeys).toBe(0);
    expect(r.totalUsages).toBe(0);
  });
});

describe('dangling reference not healthy', () => {
  it('does not count a key with no locale as healthy', () => {
    const locales = [{ path: '/x/en.json', locale: 'en', format: 'json' as const, entries: { greeting: 'Hi' } }];
    const usages = [{ key: 'a', file: '/x/app.ts', line: 1, column: 1, wrapper: 't' }];
    const report = buildStaleReport(locales, usages);
    expect(report.healthyKeys).not.toContain('a');
    expect(report.missingInLocales.find(m => m.key === 'a')?.missingIn).toEqual(['en']);
  });
});
