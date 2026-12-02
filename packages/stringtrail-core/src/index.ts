export const STRINGTRAIL_CORE_VERSION = '0.1.0';

export type { Usage } from './scanner/index.js';
export { buildKeyMap, usagesForKey, keyForUsage, usageIndex } from './map/index.js';
export { diffLocales, extractPlaceholders } from './diff/index.js';
export type { DiffResult, KeyDiff } from './diff/index.js';
export type { KeyMap } from './map/index.js';
export { copyValue, editValueInContent, editValueInFile, addValueInContent } from './edit/index.js';
export type { CopyResult, EditResult } from './edit/index.js';
export { buildStaleReport } from './stale/index.js';
export { coverageForLocale, coverageForKey, coverageForFile, coverageReport } from './coverage/index.js';
export type { LocaleCoverage, KeyCoverage, FileCoverage } from './coverage/index.js';
export type { StaleReport } from './stale/index.js';
import type { Usage } from './scanner/index.js';

export interface ScanResult {
  locales: import('./locale/index.js').LocaleFile[];
  usages: Usage[];
}

export { scanSourceContent, scanSourceFile, scanSources } from './scanner/index.js';
export {
  detectFormat,
  localeFromPath,
  parseJson,
  parseYaml,
  parsePo,
  parseXliff,
  parseLocaleContent,
  parseLocaleFile,
} from './locale/index.js';
export type { LocaleFile, LocaleFormat } from './locale/index.js';

export function placeholder(): string {
  return STRINGTRAIL_CORE_VERSION;
}
