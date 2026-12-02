import * as fs from 'node:fs';
import type { LocaleFile, LocaleFormat } from '../locale/index.js';
import { detectFormat, parseLocaleFile } from '../locale/index.js';

export interface CopyResult {
  key: string;
  locale: string;
  value: string;
}

export interface EditResult {
  path: string;
  key: string;
  oldValue: string | undefined;
  newValue: string;
  changed: boolean;
  /** true when the key was missing and had to be added */
  added?: boolean;
}

/** One-click copy: return the value of a key from a locale file. */
export function copyValue(locale: LocaleFile, key: string): CopyResult {
  if (!(key in locale.entries)) {
    throw new Error(`Key "${key}" not found in locale "${locale.locale}" (${locale.path})`);
  }
  return { key, locale: locale.locale, value: locale.entries[key] };
}

function leafKey(key: string): string {
  const parts = key.split('.');
  return parts[parts.length - 1];
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function editJson(content: string, key: string, newValue: string): string {
  const leaf = leafKey(key);
  const re = new RegExp(`("${escapeRegex(leaf)}"\\s*:\\s*)"((?:[^"\\\\]|\\\\.)*)"`, 'g');
  let replaced = false;
  const out = content.replace(re, (m, prefix) => {
    if (replaced) return m;
    replaced = true;
    return `${prefix}${JSON.stringify(newValue)}`;
  });
  if (!replaced) throw new Error(`Key "${key}" not found in JSON content`);
  return out;
}

function yamlScalar(v: string): string {
  if (/^[A-Za-z0-9_./-]+$/.test(v) && !/^(true|false|null|yes|no|on|off)$/i.test(v)) return v;
  return JSON.stringify(v);
}

function editYaml(content: string, key: string, newValue: string): string {
  const leaf = leafKey(key);
  const re = new RegExp(`^(\\s*)(?:"${escapeRegex(leaf)}"|'${escapeRegex(leaf)}'|${escapeRegex(leaf)})(\\s*:\\s*)(.*)$`, 'm');
  const m = content.match(re);
  if (!m) throw new Error(`Key "${key}" not found in YAML content`);
  const replacement = `${m[1]}${leaf}: ${yamlScalar(newValue)}`;
  return content.replace(re, replacement);
}

function editPo(content: string, key: string, newValue: string): string {
  const lines = content.split(/\r?\n/);
  const msgidRe = new RegExp(`^\\s*msgid\\s+"((?:[^"\\\\]|\\\\.)*)"\\s*$`);
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(msgidRe);
    if (!m) continue;
    let msgid: string;
    try { msgid = JSON.parse(`"${m[1]}"`); } catch { continue; }
    if (msgid !== key) continue;
    // find msgstr on next non-empty line
    for (let j = i + 1; j < lines.length; j++) {
      const mm = lines[j].match(/^(\s*msgstr\s+)"((?:[^"\\]|\\.)*)"\s*$/);
      if (mm) {
        lines[j] = `${mm[1]}${JSON.stringify(newValue)}`;
        return lines.join('\n');
      }
      if (lines[j].trim() === '') continue;
      break;
    }
    throw new Error(`msgstr for key "${key}" not found`);
  }
  throw new Error(`Key "${key}" not found in PO content`);
}

function editXliff(content: string, key: string, newValue: string): string {
  const re = new RegExp(`(<trans-unit[^>]*\\bid="${escapeRegex(key)}"[^>]*>)([\\s\\S]*?)(<\\/trans-unit>)`, 'i');
  const m = content.match(re);
  if (!m) throw new Error(`Key "${key}" not found in XLIFF content`);
  const body = m[2];
  const targetRe = /(<target[^>]*>)([\s\S]*?)(<\/target>)/i;
  const tm = body.match(targetRe);
  if (!tm) throw new Error(`<target> for key "${key}" not found`);
  const escaped = newValue.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const newBody = body.replace(targetRe, `${tm[1]}${escaped}${tm[3]}`);
  return content.replace(re, `${m[1]}${newBody}${m[3]}`);
}

/** Edit a key's value in raw content, preserving surrounding formatting. */
export function editValueInContent(content: string, format: LocaleFormat, key: string, newValue: string): string {
  switch (format) {
    case 'json': case 'jsonc': return editJson(content, key, newValue);
    case 'yaml': return editYaml(content, key, newValue);
    case 'po': return editPo(content, key, newValue);
    case 'xliff': return editXliff(content, key, newValue);
  }
}

/** Edit a key's value in a locale file on disk. Returns the edit result.
 *  If the key is missing, it is added to the file (fallback). */
export function editValueInFile(filePath: string, key: string, newValue: string): EditResult {
  const format = detectFormat(filePath);
  const content = fs.readFileSync(filePath, 'utf8');
  const parsed = parseLocaleFile(filePath);
  const oldValue = parsed.entries[key];
  let newContent: string;
  let added = false;
  if (oldValue === undefined) {
    newContent = addValueInContent(content, format, key, newValue);
    added = true;
  } else {
    try {
      newContent = editValueInContent(content, format, key, newValue);
    } catch (err) {
      throw new Error(`Key "${key}" not found in ${format.toUpperCase()} content of ${filePath}: ${(err as Error).message}`);
    }
  }
  const changed = newContent !== content;
  if (changed) fs.writeFileSync(filePath, newContent, 'utf8');
  return { path: filePath, key, oldValue, newValue, changed, added };
}

function addJson(content: string, key: string, newValue: string): string {
  const trimmed = content.trimEnd();
  const idx = trimmed.lastIndexOf('}');
  if (idx === -1) throw new Error('Invalid JSON content');
  const before = trimmed.slice(0, idx).trimEnd();
  const prefix = before === '{' || before.endsWith('{') ? '' : ',';
  return `${before}${prefix}\n  ${JSON.stringify(key)}: ${JSON.stringify(newValue)}\n${trimmed.slice(idx)}`;
}

function addYaml(content: string, key: string, newValue: string): string {
  const sep = content.endsWith('\n') || content.trim() === '' ? '' : '\n';
  return `${content}${sep}${key}: ${yamlScalar(newValue)}\n`;
}

function addPo(content: string, key: string, newValue: string): string {
  const sep = content.endsWith('\n') || content.trim() === '' ? '' : '\n';
  return `${content}${sep}\nmsgid ${JSON.stringify(key)}\nmsgstr ${JSON.stringify(newValue)}\n`;
}

function addXliff(content: string, key: string, newValue: string): string {
  const escaped = newValue.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const unit = `  <trans-unit id="${key}">\n    <source>${escaped}</source>\n    <target>${escaped}</target>\n  </trans-unit>\n`;
  const idx = content.lastIndexOf('</xliff>');
  if (idx === -1) throw new Error('Invalid XLIFF content');
  return `${content.slice(0, idx)}${unit}${content.slice(idx)}`;
}

/** Add a missing key to content, preserving formatting as much as possible. */
export function addValueInContent(content: string, format: LocaleFormat, key: string, newValue: string): string {
  switch (format) {
    case 'json': case 'jsonc': return addJson(content, key, newValue);
    case 'yaml': return addYaml(content, key, newValue);
    case 'po': return addPo(content, key, newValue);
    case 'xliff': return addXliff(content, key, newValue);
  }
}
