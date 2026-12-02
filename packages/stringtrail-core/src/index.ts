export const STRINGTRAIL_CORE_VERSION = '0.1.0';

export interface Usage {
  key: string;
  file: string;
  line: number;
  column: number;
  wrapper: string;
}

export interface ScanResult {
  locales: import('./locale/index.js').LocaleFile[];
  usages: Usage[];
}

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
