import type { LocaleFile } from '../locale/index.js';

export interface KeyDiff {
  key: string;
  /** locale -> value (undefined if missing) */
  values: Record<string, string | undefined>;
  /** locales missing this key */
  missing: string[];
  /** locale -> placeholders that differ from reference (sorted) */
  placeholderMismatch: Record<string, string[]>;
  /** placeholders in reference value */
  referencePlaceholders: string[];
}

export interface DiffResult {
  reference: string;
  locales: string[];
  keys: KeyDiff[];
  /** keys missing in at least one non-reference locale */
  missingKeys: string[];
  /** keys present in a non-reference locale but missing in reference */
  extraKeys: string[];
}

const PLACEHOLDER_RE = /\{\{[^}]+\}\}|\$\{[^}]+\}|%\{[^}]+\}|%[sd]|\{[^{}]+\}/g;

export function extractPlaceholders(value: string): string[] {
  const found = new Set<string>();
  PLACEHOLDER_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = PLACEHOLDER_RE.exec(value)) !== null) found.add(m[0]);
  return [...found].sort();
}

function diffSets(a: string[], b: string[]): string[] {
  const setA = new Set(a);
  const setB = new Set(b);
  const out = new Set<string>();
  for (const x of setA) if (!setB.has(x)) out.add(`missing:${x}`);
  for (const x of setB) if (!setA.has(x)) out.add(`extra:${x}`);
  return [...out].sort();
}

export function diffLocales(locales: LocaleFile[], referenceLocale?: string): DiffResult {
  if (locales.length === 0) throw new Error('diffLocales: no locales provided');
  const ref = referenceLocale
    ? locales.find(l => l.locale === referenceLocale)
    : locales[0];
  if (!ref) throw new Error(`diffLocales: reference locale '${referenceLocale}' not found`);

  const allKeys = new Set<string>();
  for (const l of locales) for (const k of Object.keys(l.entries)) allKeys.add(k);

  const keys: KeyDiff[] = [];
  const missingKeys: string[] = [];
  const extraKeys: string[] = [];

  for (const key of allKeys) {
    const values: Record<string, string | undefined> = {};
    const missing: string[] = [];
    for (const l of locales) {
      const v = l.entries[key];
      values[l.locale] = v;
      if (v === undefined) missing.push(l.locale);
    }
    const refValue = ref.entries[key];
    const refPlaceholders = refValue !== undefined ? extractPlaceholders(refValue) : [];
    const placeholderMismatch: Record<string, string[]> = {};
    for (const l of locales) {
      if (l.locale === ref.locale) continue;
      const v = l.entries[key];
      if (v === undefined) continue;
      const diff = diffSets(refPlaceholders, extractPlaceholders(v));
      if (diff.length > 0) placeholderMismatch[l.locale] = diff;
    }
    keys.push({ key, values, missing, placeholderMismatch, referencePlaceholders: refPlaceholders });
    if (missing.length > 0 && !missing.includes(ref.locale)) missingKeys.push(key);
    if (refValue === undefined && missing.includes(ref.locale)) extraKeys.push(key);
  }

  keys.sort((a, b) => a.key.localeCompare(b.key));
  return {
    reference: ref.locale,
    locales: locales.map(l => l.locale),
    keys,
    missingKeys: [...new Set(missingKeys)].sort(),
    extraKeys: [...new Set(extraKeys)].sort(),
  };
}
