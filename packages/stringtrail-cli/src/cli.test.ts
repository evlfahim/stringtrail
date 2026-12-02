import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { execFileSync } from 'node:child_process';

const CLI = path.resolve(__dirname, '../dist/cli.js');

let tmp: string;
beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'stringtrail-cli-'));
  fs.mkdirSync(path.join(tmp, 'locales'), { recursive: true });
  fs.mkdirSync(path.join(tmp, 'src'), { recursive: true });
  fs.writeFileSync(path.join(tmp, 'locales', 'en.json'), JSON.stringify({ greeting: 'Hello', unused: 'x' }, null, 2));
  fs.writeFileSync(path.join(tmp, 'locales', 'de.json'), JSON.stringify({ greeting: 'Hallo' }, null, 2));
  fs.writeFileSync(path.join(tmp, 'src', 'app.ts'), "import { t } from './i18n';\nconst a = t('greeting');\nconst b = t('missing.key');\n");
});
afterEach(() => { fs.rmSync(tmp, { recursive: true, force: true }); });

function run(args: string[]): string {
  return execFileSync('node', [CLI, ...args, '-p', tmp], { encoding: 'utf8' });
}

describe('stringtrail CLI', () => {
  it('scan lists locales and usages', () => {
    const out = run(['scan']);
    expect(out).toContain('Locale files: 2');
    expect(out).toContain('greeting');
    expect(out).toContain('missing.key');
  });
  it('diff reports missing keys', () => {
    const out = run(['diff']);
    expect(out).toContain('reference: en');
    expect(out).toContain('unused');
  });
  it('stale reports unused and dangling', () => {
    const out = run(['stale']);
    expect(out).toContain('unused');
    expect(out).toContain('missing.key');
  });
  it('coverage reports per-locale and per-key badges', () => {
    const out = run(['coverage']);
    expect(out).toContain('Overall:');
    expect(out).toContain('en:');
    expect(out).toContain('greeting');
  });
  it('copy prints the value', () => {
    const out = run(['copy', 'greeting']);
    expect(out.trim()).toBe('Hello');
  });
  it('copy --locale de prints de value', () => {
    const out = execFileSync('node', [CLI, 'copy', 'greeting', '--locale', 'de', '-p', tmp], { encoding: 'utf8' });
    expect(out.trim()).toBe('Hallo');
  });
  it('edit updates a value in place', () => {
    const out = run(['edit', 'greeting', 'Hi there']);
    expect(out).toContain('Updated "greeting"');
    const content = fs.readFileSync(path.join(tmp, 'locales', 'en.json'), 'utf8');
    expect(JSON.parse(content).greeting).toBe('Hi there');
  });
  it('edit adds a missing key with clear output', () => {
    const out = run(['edit', 'farewell', 'Tschüss', '--locale', 'de']);
    expect(out).toContain('Added "farewell"');
    const content = fs.readFileSync(path.join(tmp, 'locales', 'de.json'), 'utf8');
    expect(JSON.parse(content).farewell).toBe('Tschüss');
  });
  it('stale does not count dangling references as healthy', () => {
    const out = run(['stale']);
    const healthyLine = out.split('\n').find(l => l.startsWith('Healthy keys:'));
    expect(healthyLine).toContain('1');
  });
  it('edit --locale de updates de value', () => {
    run(['edit', 'greeting', 'Hallo Welt', '--locale', 'de']);
    const content = fs.readFileSync(path.join(tmp, 'locales', 'de.json'), 'utf8');
    expect(JSON.parse(content).greeting).toBe('Hallo Welt');
  });
});
