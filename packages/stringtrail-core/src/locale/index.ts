import * as fs from 'node:fs';
import * as path from 'node:path';
import * as yaml from 'js-yaml';
import { XMLParser } from 'fast-xml-parser';

export type LocaleFormat = 'json' | 'jsonc' | 'yaml' | 'po' | 'xliff';

export interface LocaleFile {
  path: string;
  locale: string;
  format: LocaleFormat;
  entries: Record<string, string>;
}

export function detectFormat(filePath: string): LocaleFormat {
  const ext = path.extname(filePath).toLowerCase();
  switch (ext) {
    case '.json': return 'json';
    case '.jsonc': case '.json5': return 'jsonc';
    case '.yaml': case '.yml': return 'yaml';
    case '.po': return 'po';
    case '.xlf': case '.xliff': return 'xliff';
    default: throw new Error(`Unsupported locale file extension: ${ext}`);
  }
}

export function localeFromPath(filePath: string): string {
  const base = path.basename(filePath).replace(/\.[^.]+$/, '');
  return base;
}

function flatten(obj: unknown, prefix: string, out: Record<string, string>): void {
  if (obj === null || obj === undefined) return;
  if (typeof obj === 'object' && !Array.isArray(obj)) {
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      const key = prefix ? `${prefix}.${k}` : k;
      flatten(v, key, out);
    }
  } else if (typeof obj === 'string') {
    out[prefix] = obj;
  } else if (typeof obj === 'number' || typeof obj === 'boolean') {
    out[prefix] = String(obj);
  }
}

function stripJsonComments(src: string): string {
  let out = '';
  let i = 0;
  let inString = false;
  let escape = false;
  while (i < src.length) {
    const c = src[i];
    const next = src[i + 1];
    if (inString) {
      out += c;
      if (escape) escape = false;
      else if (c === '\\') escape = true;
      else if (c === '"') inString = false;
      i++;
      continue;
    }
    if (c === '"') { inString = true; out += c; i++; continue; }
    if (c === '/' && next === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
    if (c === '/' && next === '*') { i += 2; while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) i++; i += 2; continue; }
    out += c;
    i++;
  }
  return out;
}

function stripTrailingCommas(src: string): string {
  return src.replace(/,(\s*[}\]])/g, '$1');
}

export function parseJson(content: string): Record<string, string> {
  const data = JSON.parse(stripTrailingCommas(stripJsonComments(content)));
  const out: Record<string, string> = {};
  flatten(data, '', out);
  return out;
}

export function parseYaml(content: string): Record<string, string> {
  const data = yaml.load(content);
  const out: Record<string, string> = {};
  flatten(data, '', out);
  return out;
}

function parsePoString(raw: string): string {
  // raw is the quoted string including quotes
  return JSON.parse(raw);
}

export function parsePo(content: string): Record<string, string> {
  const entries: Record<string, string> = {};
  const lines = content.split(/\r?\n/);
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (line.trim() === '' || line.trim().startsWith('#')) { i++; continue; }
    if (line.trim().startsWith('msgid')) {
      let msgid = '';
      let msgstr = '';
      let j = i;
      // collect msgid (possibly multi-line)
      let m = line.match(/^\s*msgid\s+(.*)$/);
      if (m) {
        let part = m[1].trim();
        if (part.startsWith('"')) {
          msgid += parsePoString(part);
          j++;
          while (j < lines.length && lines[j].trim().startsWith('"')) {
            msgid += parsePoString(lines[j].trim());
            j++;
          }
        }
      }
      // collect msgstr
      if (j < lines.length && lines[j].trim().startsWith('msgstr')) {
        const m2 = lines[j].match(/^\s*msgstr\s+(.*)$/);
        if (m2) {
          let part = m2[1].trim();
          if (part.startsWith('"')) {
            msgstr += parsePoString(part);
            j++;
            while (j < lines.length && lines[j].trim().startsWith('"')) {
              msgstr += parsePoString(lines[j].trim());
              j++;
            }
          }
        }
      }
      if (msgid && msgid !== '') entries[msgid] = msgstr;
      i = j;
      continue;
    }
    i++;
  }
  return entries;
}

export function parseXliff(content: string): Record<string, string> {
  const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@_', isArray: (name) => name === 'trans-unit' });
  const doc = parser.parse(content);
  const out: Record<string, string> = {};
  const findTransUnits = (node: unknown): unknown[] => {
    if (!node || typeof node !== 'object') return [];
    if (Array.isArray(node)) return node.flatMap(findTransUnits);
    const obj = node as Record<string, unknown>;
    if (obj['trans-unit']) {
      const tu = obj['trans-unit'];
      return Array.isArray(tu) ? tu : [tu];
    }
    return Object.values(obj).flatMap(findTransUnits);
  };
  for (const tu of findTransUnits(doc)) {
    const o = tu as Record<string, unknown>;
    const id = o['@_id'];
    if (!id) continue;
    const target = o['target'] ?? o['source'];
    if (typeof target === 'string') out[String(id)] = target;
    else if (target && typeof target === 'object') {
      const t = target as Record<string, unknown>;
      out[String(id)] = String(t['#text'] ?? '');
    }
  }
  return out;
}

export function parseLocaleContent(content: string, format: LocaleFormat): Record<string, string> {
  switch (format) {
    case 'json': case 'jsonc': return parseJson(content);
    case 'yaml': return parseYaml(content);
    case 'po': return parsePo(content);
    case 'xliff': return parseXliff(content);
  }
}

export function parseLocaleFile(filePath: string): LocaleFile {
  const format = detectFormat(filePath);
  const content = fs.readFileSync(filePath, 'utf8');
  return {
    path: filePath,
    locale: localeFromPath(filePath),
    format,
    entries: parseLocaleContent(content, format),
  };
}
