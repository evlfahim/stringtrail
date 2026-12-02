import type { Usage } from '../scanner/index.js';
import type { LocaleFile } from '../locale/index.js';
import { buildKeyMap } from '../map/index.js';

export interface StaleReport {
  /** keys present in locale files but never referenced in code */
  unusedKeys: { key: string; locales: string[] }[];
  /** usages whose key is not present in any locale file */
  danglingReferences: { usage: Usage; key: string }[];
  /** keys referenced in code but missing from at least one locale */
  missingInLocales: { key: string; missingIn: string[] }[];
  /** keys referenced in code and present in all locales */
  healthyKeys: string[];
  totalKeys: number;
  totalUsages: number;
}

export function buildStaleReport(locales: LocaleFile[], usages: Usage[]): StaleReport {
  const map = buildKeyMap(usages);
  const referenced = new Set(map.keys);
  const localeKeys = new Set<string>();
  for (const l of locales) for (const k of Object.keys(l.entries)) localeKeys.add(k);

  const unusedKeys: { key: string; locales: string[] }[] = [];
  for (const key of localeKeys) {
    if (!referenced.has(key)) {
      unusedKeys.push({ key, locales: locales.filter(l => key in l.entries).map(l => l.locale) });
    }
  }
  unusedKeys.sort((a, b) => a.key.localeCompare(b.key));

  const danglingReferences: { usage: Usage; key: string }[] = [];
  for (const u of usages) {
    if (!localeKeys.has(u.key)) danglingReferences.push({ usage: u, key: u.key });
  }

  const missingInLocales: { key: string; missingIn: string[] }[] = [];
  const healthyKeys: string[] = [];
  for (const key of map.keys) {
    if (locales.length === 0 || !locales.some(l => key in l.entries)) {
      missingInLocales.push({ key, missingIn: locales.map(l => l.locale) });
      continue;
    }
    const missingIn = locales.filter(l => !(key in l.entries)).map(l => l.locale);
    if (missingIn.length > 0) missingInLocales.push({ key, missingIn });
    else healthyKeys.push(key);
  }

  return {
    unusedKeys,
    danglingReferences,
    missingInLocales,
    healthyKeys,
    totalKeys: localeKeys.size,
    totalUsages: usages.length,
  };
}
