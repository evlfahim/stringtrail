import { describe, it, expect } from 'vitest';
import { parseJson, parseYaml, parsePo, parseXliff, parseLocaleContent, detectFormat } from './index.js';

describe('detectFormat', () => {
  it('detects by extension', () => {
    expect(detectFormat('a/b/en.json')).toBe('json');
    expect(detectFormat('a/b/en.jsonc')).toBe('jsonc');
    expect(detectFormat('a/b/en.yaml')).toBe('yaml');
    expect(detectFormat('a/b/en.yml')).toBe('yaml');
    expect(detectFormat('a/b/en.po')).toBe('po');
    expect(detectFormat('a/b/en.xlf')).toBe('xliff');
  });
});

describe('parseJson', () => {
  it('parses flat and nested keys', () => {
    expect(parseJson('{"a":"b","nested":{"x":"y"}}')).toEqual({ a: 'b', 'nested.x': 'y' });
  });
  it('strips comments and trailing commas', () => {
    expect(parseJson('{ // hi\n "a": "b", }')).toEqual({ a: 'b' });
  });
});

describe('parseYaml', () => {
  it('flattens nested yaml', () => {
    expect(parseYaml('a: b\nnested:\n  x: y\n')).toEqual({ a: 'b', 'nested.x': 'y' });
  });
});

describe('parsePo', () => {
  it('parses msgid/msgstr pairs', () => {
    const po = `msgid "greeting"\nmsgstr "Hello"\n\nmsgid "farewell"\nmsgstr "Goodbye"\n`;
    expect(parsePo(po)).toEqual({ greeting: 'Hello', farewell: 'Goodbye' });
  });
  it('handles multiline strings', () => {
    const po = `msgid "long"\nmsgstr "part1 "\n"part2"\n`;
    expect(parsePo(po)).toEqual({ long: 'part1 part2' });
  });
});

describe('parseXliff', () => {
  it('parses trans-units', () => {
    const xlf = `<?xml version="1.0"?><xliff version="1.2"><file><body><trans-unit id="greeting"><source>Hello</source><target>Hallo</target></trans-unit></body></file></xliff>`;
    expect(parseXliff(xlf)).toEqual({ greeting: 'Hallo' });
  });
});

describe('parseLocaleContent', () => {
  it('dispatches by format', () => {
    expect(parseLocaleContent('{"a":"b"}', 'json')).toEqual({ a: 'b' });
  });
});
