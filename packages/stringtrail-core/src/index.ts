export const STRINGTRAIL_CORE_VERSION = '0.1.0';

export type { Usage } from './scanner/index.js';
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
