import type { LocaleFile, Usage } from 'stringtrail-core';
import { buildStaleReport, diffLocales, buildKeyMap, coverageReport, type LocaleCoverage, type KeyCoverage, type FileCoverage } from 'stringtrail-core';

export interface TreeNode {
  id: string;
  label: string;
  description?: string;
  tooltip?: string;
  kind: 'root' | 'health' | 'missing' | 'stale' | 'key' | 'usage' | 'locale';
  children?: TreeNode[];
  key?: string;
  locale?: string;
  usage?: Usage;
  status?: 'ok' | 'warn' | 'error';
}

export interface ProjectModel {
  locales: LocaleFile[];
  usages: Usage[];
  totalKeys: number;
  totalUsages: number;
  healthyKeys: string[];
  unusedKeys: { key: string; locales: string[] }[];
  dangling: { usage: Usage; key: string }[];
  missingInLocales: { key: string; missingIn: string[] }[];
  placeholderMismatch: { key: string; locale: string; diff: string[] }[];
}

export function buildProjectModel(locales: LocaleFile[], usages: Usage[]): ProjectModel {
  const report = buildStaleReport(locales, usages);
  const placeholderMismatch: { key: string; locale: string; diff: string[] }[] = [];
  if (locales.length > 0) {
    const ref = locales.find(l => l.locale === 'en') ?? locales[0];
    const diff = diffLocales(locales, ref.locale);
    for (const k of diff.keys) {
      for (const [locale, d] of Object.entries(k.placeholderMismatch)) {
        placeholderMismatch.push({ key: k.key, locale, diff: d });
      }
    }
  }
  return {
    locales,
    usages,
    totalKeys: report.totalKeys,
    totalUsages: report.totalUsages,
    healthyKeys: report.healthyKeys,
    unusedKeys: report.unusedKeys,
    dangling: report.danglingReferences,
    missingInLocales: report.missingInLocales,
    placeholderMismatch,
  };
}

export function buildTree(model: ProjectModel): TreeNode {
  const healthy = model.healthyKeys.length;
  const total = model.totalKeys;
  const healthStatus: 'ok' | 'warn' | 'error' =
    model.dangling.length > 0 || model.missingInLocales.length > 0 ? 'warn' : 'ok';

  const missingChildren: TreeNode[] = [];
  for (const m of model.missingInLocales) {
    missingChildren.push({
      id: `missing:${m.key}`,
      label: m.key,
      description: `missing in ${m.missingIn.join(', ')}`,
      kind: 'key',
      key: m.key,
      status: 'warn',
    });
  }
  for (const p of model.placeholderMismatch) {
    missingChildren.push({
      id: `placeholder:${p.key}:${p.locale}`,
      label: `${p.key} (${p.locale})`,
      description: `placeholder mismatch: ${p.diff.join(', ')}`,
      kind: 'key',
      key: p.key,
      locale: p.locale,
      status: 'warn',
    });
  }

  const staleChildren: TreeNode[] = [];
  for (const u of model.unusedKeys) {
    staleChildren.push({
      id: `unused:${u.key}`,
      label: u.key,
      description: `unused (${u.locales.join(', ')})`,
      kind: 'key',
      key: u.key,
      status: 'warn',
    });
  }
  for (const d of model.dangling) {
    staleChildren.push({
      id: `dangling:${d.key}:${d.usage.file}:${d.usage.line}`,
      label: d.key,
      description: `${d.usage.file}:${d.usage.line}`,
      kind: 'usage',
      key: d.key,
      usage: d.usage,
      status: 'error',
    });
  }

  const localeChildren: TreeNode[] = model.locales.map(l => {
    const cov = coverageForLocale(l, model.usages);
    const icon = cov.badge === 'green' ? '$(pass)' : cov.badge === 'yellow' ? '$(warning)' : '$(error)';
    return {
      id: `locale:${l.locale}`,
      label: l.locale,
      description: `${cov.referenced}/${cov.total} (${cov.percent}%) ${icon}`,
      kind: 'locale',
      locale: l.locale,
      status: cov.badge === 'green' ? 'ok' : cov.badge === 'yellow' ? 'warn' : 'error',
      tooltip: `${l.path} — ${cov.percent}% covered`,
    };
  });

  const fileChildren: TreeNode[] = (() => {
    const files = new Map<string, Usage[]>();
    for (const u of model.usages) {
      const arr = files.get(u.file) ?? [];
      arr.push(u);
      files.set(u.file, arr);
    }
    return [...files.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([file, usages]) => ({
      id: `file:${file}`,
      label: file.split(/[\\/]/).pop() ?? file,
      description: `${usages.length} usages, ${new Set(usages.map(u => u.key)).size} keys`,
      kind: 'usage' as const,
      tooltip: file,
      status: 'ok' as const,
    }));
  })();

  return {
    id: 'root',
    label: 'StringTrail',
    kind: 'root',
    children: [
      {
        id: 'health',
        label: 'Health',
        description: `${healthy}/${total} healthy`,
        kind: 'health',
        status: healthStatus,
        children: localeChildren,
      },
      {
        id: 'missing',
        label: 'Missing / Mismatch',
        description: `${missingChildren.length}`,
        kind: 'missing',
        status: missingChildren.length > 0 ? 'warn' : 'ok',
        children: missingChildren,
      },
      {
        id: 'files',
        label: 'Files',
        description: `${fileChildren.length}`,
        kind: 'health',
        status: 'ok',
        children: fileChildren,
      },
      {
        id: 'stale',
        label: 'Stale',
        description: `${staleChildren.length}`,
        kind: 'stale',
        status: staleChildren.length > 0 ? 'warn' : 'ok',
        children: staleChildren,
      },
    ],
  };
}

export function hoverMarkdown(key: string, locales: LocaleFile[]): string {
  const lines: string[] = [`**${key}**`, ''];
  if (locales.length === 0) {
    lines.push('_No locale files found._');
    return lines.join('\n');
  }
  for (const l of locales) {
    const v = l.entries[key];
    if (v === undefined) {
      lines.push(`- **${l.locale}**: _missing_`);
    } else {
      lines.push(`- **${l.locale}**: \`${v.replace(/`/g, '\\`')}\``);
    }
  }
  return lines.join('\n');
}

export function keyUsages(usages: Usage[], key: string): Usage[] {
  return usages.filter(u => u.key === key);
}

export function extractKeyFromLiteral(text: string): string | undefined {
  const m = text.match(/(?:\bi18n\.t|\$t|\bt|\b_)\s*\(\s*(['"`])([^'"`]+)\1/);
  if (!m) return undefined;
  const key = m[2];
  if (!key || key.includes('${')) return undefined;
  return key;
}

export function newKeyFromText(text: string): string | undefined {
  // Extract a key candidate from a bare string literal or a t() call.
  const literal = text.match(/^\s*(['"`])([^'"`]+)\1\s*$/);
  if (literal) return literal[2];
  return extractKeyFromLiteral(text);
}

export function coverageForLocale(locale: LocaleFile, usages: Usage[]): LocaleCoverage {
  return coverageReport([locale], usages).locales[0];
}

export function keyCoverage(key: string, locales: LocaleFile[], usages: Usage[]): KeyCoverage {
  return coverageReport(locales, usages).keys.find(k => k.key === key) ?? { key, present: 0, total: locales.length, referenced: false, usageCount: 0, badge: 'red' };
}

export { buildKeyMap };
