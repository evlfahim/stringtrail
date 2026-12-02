import { describe, it, expect } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { scanSourceContent, scanSourceFile, scanSources } from './index.js';

describe('scanSourceContent', () => {
  it('finds t() usages with line/column', () => {
    const src = `const a = t('app.title');\nconst b = t("greeting", { name: 'x' });\n`;
    const usages = scanSourceContent(src, 'f.ts');
    expect(usages).toHaveLength(2);
    expect(usages[0]).toMatchObject({ key: 'app.title', line: 1, wrapper: 't' });
    expect(usages[1]).toMatchObject({ key: 'greeting', line: 2, wrapper: 't' });
  });

  it('finds i18n.t, $t and _ wrappers', () => {
    const src = `i18n.t('a.b');\n$t('c.d');\n_('e.f');\n`;
    const usages = scanSourceContent(src);
    expect(usages.map(u => u.wrapper)).toEqual(['i18n.t', '$t', '_']);
    expect(usages.map(u => u.key)).toEqual(['a.b', 'c.d', 'e.f']);
  });

  it('skips template literals with interpolation', () => {
    const src = 't(`prefix.${name}`);\nt(\'static.key\');';
    const usages = scanSourceContent(src);
    expect(usages).toHaveLength(1);
    expect(usages[0].key).toBe('static.key');
  });

  it('reports column of the key literal', () => {
    const src = `const x = t('key.here');`;
    const [u] = scanSourceContent(src);
    expect(u.column).toBe(14);
  });
});

describe('scanSourceFile / scanSources', () => {
  it('scans a file and a directory tree', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'st-scan-'));
    try {
      fs.writeFileSync(path.join(dir, 'a.ts'), `t('one');\n`);
      fs.mkdirSync(path.join(dir, 'sub'));
      fs.writeFileSync(path.join(dir, 'sub', 'b.js'), `i18n.t('two');\n`);
      fs.writeFileSync(path.join(dir, 'skip.txt'), `t('three');\n`);
      const fileUsages = scanSourceFile(path.join(dir, 'a.ts'));
      expect(fileUsages[0].key).toBe('one');
      const all = scanSources(dir);
      expect(all.map(u => u.key).sort()).toEqual(['one', 'two']);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
