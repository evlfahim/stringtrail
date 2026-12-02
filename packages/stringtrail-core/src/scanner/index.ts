import * as fs from 'node:fs';
import * as path from 'node:path';

export interface Usage {
  key: string;
  file: string;
  line: number;
  column: number;
  wrapper: string;
}

const WRAPPER_RE = /(?:\bi18n\.t|\$t|\bt|\b_)\s*\(\s*(['"`])([^'"`]+)\1/g;

export function scanSourceContent(content: string, file = '<inline>'): Usage[] {
  const usages: Usage[] = [];
  const lines = content.split(/\r?\n/);
  let offset = 0;
  const lineStarts: number[] = [];
  for (const line of lines) {
    lineStarts.push(offset);
    offset += line.length + 1;
  }
  for (const match of content.matchAll(WRAPPER_RE)) {
    const key = match[2];
    if (!key || key.includes('${')) continue;
    const idx = match.index ?? 0;
    // line/col of the key literal start
    const keyStart = idx + match[0].indexOf(match[1]) + 1;
    let line = 1;
    for (let i = 0; i < lineStarts.length; i++) {
      if (lineStarts[i] <= keyStart) line = i + 1;
      else break;
    }
    const col = keyStart - lineStarts[line - 1] + 1;
    const wrapper = match[0].startsWith('i18n') ? 'i18n.t' : match[0].match(/^(?:\$t|t|_|i18n\.t)/)![0];
    usages.push({ key, file, line, column: col, wrapper });
  }
  return usages;
}

export function scanSourceFile(filePath: string): Usage[] {
  const content = fs.readFileSync(filePath, 'utf8');
  return scanSourceContent(content, filePath);
}

const SOURCE_EXTS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.vue', '.svelte', '.astro']);

export function scanSources(rootDir: string, files?: string[]): Usage[] {
  const out: Usage[] = [];
  const targets = files ?? collectSourceFiles(rootDir);
  for (const f of targets) {
    try {
      out.push(...scanSourceFile(f));
    } catch {
      // skip unreadable files
    }
  }
  return out;
}

function collectSourceFiles(rootDir: string): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    let entries: fs.Dirent[];
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      if (e.name === 'node_modules' || e.name === '.git' || e.name === 'dist' || e.name === 'build') continue;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (SOURCE_EXTS.has(path.extname(e.name).toLowerCase())) out.push(p);
    }
  };
  walk(rootDir);
  return out;
}
