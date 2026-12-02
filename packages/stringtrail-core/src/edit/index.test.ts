import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { copyValue, editValueInContent, editValueInFile } from './index.js';
import type { LocaleFile } from '../locale/index.js';

const locale: LocaleFile = { path: '/tmp/en.json', locale: 'en', format: 'json', entries: { 'app.title': 'Hello', 'app.greeting': 'Hi' } };

describe('copyValue', () => {
  it('returns the value', () => {
    expect(copyValue(locale, 'app.title')).toEqual({ key: 'app.title', locale: 'en', value: 'Hello' });
  });
  it('throws for missing key', () => {
    expect(() => copyValue(locale, 'nope')).toThrow(/not found/);
  });
});

describe('editValueInContent', () => {
  it('edits JSON value preserving formatting', () => {
    const src = '{\n  "app": {\n    "title": "Hello",\n    "greeting": "Hi"\n  }\n}';
    const out = editValueInContent(src, 'json', 'app.title', 'World');
    expect(out).toContain('"title": "World"');
    expect(out).toContain('"greeting": "Hi"');
  });
  it('edits YAML value', () => {
    const src = 'app:\n  title: Hello\n  greeting: Hi\n';
    const out = editValueInContent(src, 'yaml', 'app.title', 'World');
    expect(out).toContain('title: World');
  });
  it('edits PO msgstr', () => {
    const src = 'msgid "app.title"\nmsgstr "Hello"\n\nmsgid "app.greeting"\nmsgstr "Hi"\n';
    const out = editValueInContent(src, 'po', 'app.title', 'World');
    expect(out).toContain('msgstr "World"');
    expect(out).toContain('msgstr "Hi"');
  });
  it('edits XLIFF target', () => {
    const src = '<trans-unit id="app.title"><source>Hello</source><target>Hello</target></trans-unit>';
    const out = editValueInContent(src, 'xliff', 'app.title', 'World');
    expect(out).toContain('<target>World</target>');
  });
  it('throws when key missing', () => {
    expect(() => editValueInContent('{"a":"b"}', 'json', 'zzz', 'x')).toThrow();
  });
});

describe('editValueInFile', () => {
  let dir: string;
  beforeEach(() => { dir = fs.mkdtempSync(path.join(os.tmpdir(), 'st-edit-')); });
  afterEach(() => { fs.rmSync(dir, { recursive: true, force: true }); });

  it('edits file on disk and reports old value', () => {
    const p = path.join(dir, 'en.json');
    fs.writeFileSync(p, '{\n  "app": {\n    "title": "Hello"\n  }\n}\n');
    const res = editValueInFile(p, 'app.title', 'World');
    expect(res.oldValue).toBe('Hello');
    expect(res.changed).toBe(true);
    expect(fs.readFileSync(p, 'utf8')).toContain('"title": "World"');
  });

  it('reports changed=false when value identical', () => {
    const p = path.join(dir, 'en.json');
    fs.writeFileSync(p, '{"app":{"title":"Hello"}}');
    const res = editValueInFile(p, 'app.title', 'Hello');
    expect(res.changed).toBe(false);
  });
});

describe('editValueInFile fallback', () => {
  let dir: string;
  beforeEach(() => { dir = fs.mkdtempSync(path.join(os.tmpdir(), 'st-edit-add-')); });
  afterEach(() => { fs.rmSync(dir, { recursive: true, force: true }); });

  it('adds a missing key to a JSON file', () => {
    const p = path.join(dir, 'de.json');
    fs.writeFileSync(p, '{\n  "greeting": "Hallo"\n}\n');
    const res = editValueInFile(p, 'farewell', 'Tschüss');
    expect(res.added).toBe(true);
    expect(res.oldValue).toBeUndefined();
    expect(JSON.parse(fs.readFileSync(p, 'utf8')).farewell).toBe('Tschüss');
  });

  it('adds a missing key to a YAML file', () => {
    const p = path.join(dir, 'de.yaml');
    fs.writeFileSync(p, 'greeting: Hallo\n');
    const res = editValueInFile(p, 'farewell', 'Tschüss');
    expect(res.added).toBe(true);
    expect(fs.readFileSync(p, 'utf8')).toContain('farewell: "Tschüss"');
  });

  it('adds a missing key to a PO file', () => {
    const p = path.join(dir, 'de.po');
    fs.writeFileSync(p, 'msgid "greeting"\nmsgstr "Hallo"\n');
    const res = editValueInFile(p, 'farewell', 'Tschüss');
    expect(res.added).toBe(true);
    expect(fs.readFileSync(p, 'utf8')).toContain('msgid "farewell"');
  });
});
