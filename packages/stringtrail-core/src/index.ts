export const STRINGTRAIL_CORE_VERSION = '0.1.0';

export interface LocaleFile {
  path: string;
  locale: string;
  format: 'json' | 'jsonc' | 'yaml' | 'po' | 'xliff';
  entries: Record<string, string>;
}

export interface Usage {
  key: string;
  file: string;
  line: number;
  column: number;
  wrapper: string;
}

export interface ScanResult {
  locales: LocaleFile[];
  usages: Usage[];
}

export function placeholder(): string {
  return STRINGTRAIL_CORE_VERSION;
}
