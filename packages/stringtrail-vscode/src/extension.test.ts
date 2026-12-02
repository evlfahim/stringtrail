import { describe, it, expect } from 'vitest';
import { buildProjectModel, buildTree, hoverMarkdown, keyUsages, extractKeyFromLiteral, newKeyFromText, coverageForLocale, keyCoverage } from './model.js';
import type { LocaleFile, Usage } from 'stringtrail-core';

const locales: LocaleFile[] = [
  { path: '/p/locales/en.json', locale: 'en', format: 'json', entries: { 'app.title': 'Sample App', greeting: 'Hello, {name}!', 'unused.key': 'no refs' } },
  { path: '/p/locales/de.json', locale: 'de', format: 'json', entries: { 'app.title': 'Beispiel-App', greeting: 'Hallo, {name}!' } },
];
const usages: Usage[] = [
  { key: 'app.title', file: '/p/src/app.ts', line: 3, column: 14, wrapper: 't' },
  { key: 'greeting', file: '/p/src/app.ts', line: 4, column: 14, wrapper: 't' },
  { key: 'missing.key', file: '/p/src/app.ts', line: 5, column: 14, wrapper: 't' },
];

describe('buildProjectModel', () => {
  it('computes healthy/unused/dangling/missing', () => {
    const m = buildProjectModel(locales, usages);
    expect(m.totalKeys).toBe(3);
    expect(m.totalUsages).toBe(3);
    expect(m.healthyKeys).toContain('app.title');
    expect(m.healthyKeys).toContain('greeting');
    expect(m.unusedKeys.map(u => u.key)).toContain('unused.key');
    expect(m.dangling.map(d => d.key)).toContain('missing.key');
    expect(m.missingInLocales.map(x => x.key)).toContain('missing.key');
  });
});

describe('buildTree', () => {
  it('builds root with health/missing/stale sections', () => {
    const m = buildProjectModel(locales, usages);
    const tree = buildTree(m);
    expect(tree.kind).toBe('root');
    expect(tree.children!.map(c => c.id)).toEqual(['health', 'missing', 'files', 'stale']);
    const health = tree.children![0];
    expect(health.children!.map(c => c.locale)).toEqual(['en', 'de']);
    const stale = tree.children![3];
    expect(stale.children!.length).toBeGreaterThan(0);
  });
});

describe('hoverMarkdown', () => {
  it('lists values per locale', () => {
    const md = hoverMarkdown('greeting', locales);
    expect(md).toContain('en');
    expect(md).toContain('Hello, {name}!');
    expect(md).toContain('de');
  });
  it('marks missing keys', () => {
    const md = hoverMarkdown('missing.key', locales);
    expect(md).toContain('missing');
  });
});

describe('extractKeyFromLiteral', () => {
  it('extracts key from t() call', () => {
    expect(extractKeyFromLiteral("const x = t('app.title');")).toBe('app.title');
  });
  it('extracts key from i18n.t()', () => {
    expect(extractKeyFromLiteral("i18n.t('greeting')")).toBe('greeting');
  });
  it('returns undefined for non-key lines', () => {
    expect(extractKeyFromLiteral('const x = 1;')).toBeUndefined();
  });
});

describe('newKeyFromText', () => {
  it('extracts bare literal', () => {
    expect(newKeyFromText("'some.key'")).toBe('some.key');
  });
  it('extracts from t() call', () => {
    expect(newKeyFromText("t('some.key')")).toBe('some.key');
  });
});

describe('coverage', () => {
  it('computes per-locale coverage', () => {
    const c = coverageForLocale(locales[0], usages);
    expect(c.total).toBe(3);
    expect(c.referenced).toBe(2);
    expect(c.percent).toBe(67);
  });
  it('computes per-key coverage', () => {
    const c = keyCoverage('greeting', locales, usages);
    expect(c.present).toBe(2);
    expect(c.total).toBe(2);
    expect(c.referenced).toBe(true);
  });
});

describe('keyUsages', () => {
  it('filters usages by key', () => {
    expect(keyUsages(usages, 'greeting')).toHaveLength(1);
  });
});
