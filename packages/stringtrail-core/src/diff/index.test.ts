import { describe, it, expect } from 'vitest';
import { diffLocales, extractPlaceholders } from './index.js';
import type { LocaleFile } from '../locale/index.js';

const lf = (locale: string, entries: Record<string, string>): LocaleFile => ({
  path: `${locale}.json`, locale, format: 'json', entries,
});

describe('extractPlaceholders', () => {
  it('extracts {name}, %s, {{x}}, ${y}', () => {
    expect(extractPlaceholders('Hello {name}, you have %s items')).toEqual(['%s', '{name}']);
    expect(extractPlaceholders('{{user}} says ${greeting}')).toEqual(['${greeting}', '{{user}}']);
  });
  it('returns empty for no placeholders', () => {
    expect(extractPlaceholders('plain text')).toEqual([]);
  });
});

describe('diffLocales', () => {
  it('detects missing keys per locale', () => {
    const res = diffLocales([
      lf('en', { a: 'A', b: 'B' }),
      lf('de', { a: 'A-de' }),
    ]);
    expect(res.reference).toBe('en');
    expect(res.missingKeys).toEqual(['b']);
    const b = res.keys.find(k => k.key === 'b')!;
    expect(b.missing).toEqual(['de']);
  });

  it('detects placeholder mismatch vs reference', () => {
    const res = diffLocales([
      lf('en', { greet: 'Hello {name}' }),
      lf('de', { greet: 'Hallo {user}' }),
    ]);
    const k = res.keys.find(k => k.key === 'greet')!;
    expect(k.placeholderMismatch.de).toContain('extra:{user}');
    expect(k.placeholderMismatch.de).toContain('missing:{name}');
  });

  it('flags extra keys present only in non-reference locales', () => {
    const res = diffLocales([
      lf('en', { a: 'A' }),
      lf('de', { a: 'A-de', extra: 'X' }),
    ]);
    expect(res.extraKeys).toEqual(['extra']);
  });

  it('respects explicit reference locale', () => {
    const res = diffLocales([
      lf('de', { a: 'A-de' }),
      lf('en', { a: 'A' }),
    ], 'en');
    expect(res.reference).toBe('en');
    expect(res.keys[0].referencePlaceholders).toEqual([]);
  });

  it('throws on empty locales', () => {
    expect(() => diffLocales([])).toThrow();
  });
});
