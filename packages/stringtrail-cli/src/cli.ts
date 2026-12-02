#!/usr/bin/env node
import * as fs from 'node:fs';
import * as path from 'node:path';
import { Command } from 'commander';
import {
  STRINGTRAIL_CORE_VERSION,
  parseLocaleFile,
  scanSources,
  buildKeyMap,
  diffLocales,
  buildStaleReport,
  copyValue,
  editValueInFile,
  coverageReport,
  type LocaleFile,
  type Usage,
} from 'stringtrail-core';

const LOCALE_EXTS = new Set(['.json', '.jsonc', '.json5', '.yaml', '.yml', '.po', '.xlf', '.xliff']);
const LOCALE_DIRS = ['locales', 'locale', 'i18n', 'translations', 'lang', 'languages'];

function findLocaleFiles(root: string): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    let entries: fs.Dirent[];
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      if (e.name === 'node_modules' || e.name === '.git' || e.name === 'dist' || e.name === 'build') continue;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) {
        if (LOCALE_DIRS.includes(e.name)) {
          for (const f of fs.readdirSync(p)) {
            const fp = path.join(p, f);
            if (LOCALE_EXTS.has(path.extname(f).toLowerCase())) out.push(fp);
          }
        } else walk(p);
      } else if (LOCALE_EXTS.has(path.extname(e.name).toLowerCase()) && /(^|[._-])(en|de|fr|es|ja|zh|pt|it|nl|pl|ru|ko|ar|hi|tr|vi|id|sv|da|no|fi|cs|uk|he|th|el|ro|hu|bg|hr|sk|sl|lt|lv|et|ga|cy|mt|is|af|sw|am|az|ka|hy|mn|ne|si|km|lo|my|tl|jv|su)([._-]|\.|$)/i.test(path.basename(e.name, path.extname(e.name)))) {
        out.push(p);
      }
    }
  };
  walk(root);
  return [...new Set(out)].sort();
}

function loadProject(root: string): { locales: LocaleFile[]; usages: Usage[] } {
  const files = findLocaleFiles(root);
  const locales: LocaleFile[] = [];
  for (const f of files) {
    try { locales.push(parseLocaleFile(f)); } catch (err) {
      console.error(`Skipping unreadable locale file ${f}: ${(err as Error).message}`);
    }
  }
  const usages = scanSources(root);
  return { locales, usages };
}

function pickReference(locales: LocaleFile[], preferred?: string): LocaleFile {
  if (preferred) {
    const f = locales.find((l) => l.locale === preferred);
    if (f) return f;
  }
  const en = locales.find((l) => l.locale === 'en');
  if (en) return en;
  if (locales.length > 0) {
    console.error(`Hint: no "en" locale found; defaulting to "${locales[0].locale}" (${locales[0].path}). Use --locale to pick another.`);
  }
  return locales[0];
}

function rel(root: string, p: string): string {
  return path.relative(root, p) || p;
}

const program = new Command();
program
  .name('stringtrail')
  .description('Local-first i18n trail: key-to-code map, locale diffs and stale usage')
  .version(STRINGTRAIL_CORE_VERSION);

program.command('scan')
  .description('Scan a project for locale files and key usages')
  .option('-p, --path <path>', 'project path', '.')
  .action((opts) => {
    const root = path.resolve(opts.path);
    const { locales, usages } = loadProject(root);
    const map = buildKeyMap(usages);
    console.log(`StringTrail scan — ${root}`);
    console.log(`Locale files: ${locales.length}`);
    for (const l of locales) {
      console.log(`  ${l.locale} (${l.format}) — ${Object.keys(l.entries).length} keys — ${rel(root, l.path)}`);
    }
    console.log(`Usages: ${usages.length}`);
    for (const u of usages) {
      console.log(`  ${u.key}  ${rel(root, u.file)}:${u.line}:${u.column}  (${u.wrapper})`);
    }
    console.log(`Keys referenced: ${map.keys.length}`);
  });

program.command('diff')
  .description('Diff locale files per key (missing keys, placeholder mismatch)')
  .option('-p, --path <path>', 'project path', '.')
  .option('--reference <locale>', 'reference locale (default: first locale)')
  .action((opts) => {
    const root = path.resolve(opts.path);
    const { locales } = loadProject(root);
    if (locales.length === 0) { console.error('No locale files found.'); process.exitCode = 1; return; }
    const result = diffLocales(locales, pickReference(locales, opts.reference).locale);
    console.log(`StringTrail diff — reference: ${result.reference}`);
    for (const k of result.keys) {
      const vals = result.locales.map((l) => {
        const v = k.values[l];
        return `${l}=${v === undefined ? '<missing>' : JSON.stringify(v)}`;
      }).join('  ');
      console.log(`${k.key}\n  ${vals}`);
      if (k.missing.length > 0) console.log(`  missing in: ${k.missing.join(', ')}`);
      for (const [loc, diff] of Object.entries(k.placeholderMismatch)) {
        console.log(`  placeholder mismatch in ${loc}: ${diff.join(', ')}`);
      }
    }
    if (result.missingKeys.length) console.log(`\nMissing keys (vs reference): ${result.missingKeys.join(', ')}`);
    if (result.extraKeys.length) console.log(`Extra keys (not in reference): ${result.extraKeys.join(', ')}`);
  });

program.command('stale')
  .description('Report unused keys and dangling references')
  .option('-p, --path <path>', 'project path', '.')
  .action((opts) => {
    const root = path.resolve(opts.path);
    const { locales, usages } = loadProject(root);
    const report = buildStaleReport(locales, usages);
    console.log(`StringTrail stale — ${root}`);
    console.log(`Total keys: ${report.totalKeys}  Total usages: ${report.totalUsages}`);
    console.log(`\nUnused keys (no code references): ${report.unusedKeys.length}`);
    for (const u of report.unusedKeys) console.log(`  ${u.key}  (locales: ${u.locales.join(', ')})`);
    console.log(`\nDangling references (no key in any locale): ${report.danglingReferences.length}`);
    for (const d of report.danglingReferences) console.log(`  ${d.key}  ${rel(root, d.usage.file)}:${d.usage.line}:${d.usage.column}`);
    console.log(`\nMissing in locales: ${report.missingInLocales.length}`);
    for (const m of report.missingInLocales) console.log(`  ${m.key}  missing in: ${m.missingIn.join(', ')}`);
    console.log(`\nHealthy keys: ${report.healthyKeys.length}`);
  });

program.command('coverage')
  .description('Show per-locale, per-key and per-file coverage badges')
  .option('-p, --path <path>', 'project path', '.')
  .action((opts) => {
    const root = path.resolve(opts.path);
    const { locales, usages } = loadProject(root);
    if (locales.length === 0) { console.error('No locale files found.'); process.exitCode = 1; return; }
    const report = coverageReport(locales, usages);
    console.log(`StringTrail coverage — ${root}`);
    console.log(`Overall: ${report.overallPercent}%`);
    console.log('\nPer-locale:');
    for (const c of report.locales) {
      console.log(`  ${c.locale}: ${c.referenced}/${c.total} (${c.percent}%) [${c.badge}]`);
    }
    console.log('\nPer-key:');
    for (const c of report.keys) {
      console.log(`  ${c.key}: present ${c.present}/${c.total}, usages ${c.usageCount} [${c.badge}]`);
    }
    console.log('\nPer-file:');
    for (const c of report.files) {
      console.log(`  ${rel(root, c.file)}: ${c.usages} usages, ${c.keys} keys`);
    }
  });

program.command('copy')
  .description('Copy a locale value to stdout')
  .argument('<key>', 'key to copy')
  .option('-p, --path <path>', 'project path', '.')
  .option('--locale <locale>', 'locale to read (default: first locale)')
  .action((key, opts) => {
    const root = path.resolve(opts.path);
    const { locales } = loadProject(root);
    if (locales.length === 0) { console.error('No locale files found.'); process.exitCode = 1; return; }
    const locale = opts.locale ? locales.find((l) => l.locale === opts.locale) : pickReference(locales);
    if (!locale) { console.error(`Locale "${opts.locale}" not found.`); process.exitCode = 1; return; }
    try {
      const result = copyValue(locale, key);
      console.log(result.value);
    } catch (err) {
      console.error((err as Error).message);
      process.exitCode = 1;
    }
  });


program.command('edit')
  .description('Edit a locale value in place (round-trip preserving formatting)')
  .argument('<key>', 'key to edit')
  .argument('<value>', 'new value')
  .option('-p, --path <path>', 'project path', '.')
  .option('--locale <locale>', 'locale to edit (default: first locale)')
  .action((key, value, opts) => {
    const root = path.resolve(opts.path);
    const { locales } = loadProject(root);
    if (locales.length === 0) { console.error('No locale files found.'); process.exitCode = 1; return; }
    const locale = opts.locale ? locales.find((l) => l.locale === opts.locale) : pickReference(locales);
    if (!locale) { console.error(`Locale "${opts.locale}" not found.`); process.exitCode = 1; return; }
    try {
      const result = editValueInFile(locale.path, key, value);
      if (result.added) {
        console.log(`Added "${key}" to ${result.path} (${locale.locale})`);
        console.log(`  new: ${result.newValue}`);
      } else if (result.changed) {
        console.log(`Updated "${key}" in ${result.path} (${locale.locale})`);
        console.log(`  old: ${result.oldValue ?? '<missing>'}`);
        console.log(`  new: ${result.newValue}`);
      } else {
        console.log(`No change for "${key}" (value identical)`);
      }
    } catch (err) {
      console.error(`Edit failed for "${key}" in locale "${locale.locale}" (${locale.path}): ${(err as Error).message}`);
      process.exitCode = 1;
    }
  });

program.parseAsync(process.argv);
