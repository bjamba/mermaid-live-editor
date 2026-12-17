import { describe, expect, it } from 'vitest';
import { baseNameOf, stripExtension, toFileName } from './fileName';

const base = 'mermaid-diagram-2026-12-17-083000';

describe('baseNameOf', () => {
  it('drops only the last extension', () => {
    expect(baseNameOf('design.mmd')).toBe('design');
    expect(baseNameOf('api.v2.mermaid')).toBe('api.v2');
  });

  it('leaves names without an extension alone', () => {
    expect(baseNameOf('design')).toBe('design');
  });
});

describe('stripExtension', () => {
  it('removes the matching extension in any case', () => {
    expect(stripExtension('api-v2.mmd', 'mmd')).toBe('api-v2');
    expect(stripExtension('api-v2.MMD', 'mmd')).toBe('api-v2');
  });

  it('leaves other names alone', () => {
    expect(stripExtension('api-v2', 'mmd')).toBe('api-v2');
    expect(stripExtension('api-v2.svg', 'mmd')).toBe('api-v2.svg');
  });
});

describe('toFileName', () => {
  it('adds the extension to a plain name', () => {
    expect(toFileName('api-v2', 'mmd', base)).toBe('api-v2.mmd');
  });

  it('does not add the extension twice', () => {
    expect(toFileName('api-v2.mmd', 'mmd', base)).toBe('api-v2.mmd');
    expect(toFileName('api-v2.MMD', 'mmd', base)).toBe('api-v2.mmd');
  });

  it('keeps the name when the extension is for a different type', () => {
    expect(toFileName('diagram.png', 'mmd', base)).toBe('diagram.png.mmd');
  });

  it('falls back to the default name when the input is blank', () => {
    expect(toFileName('', 'svg', base)).toBe(`${base}.svg`);
    expect(toFileName('   ', 'svg', base)).toBe(`${base}.svg`);
  });

  it('replaces characters that are not allowed in file names', () => {
    expect(toFileName('a/b\\c:d*e?f"g<h>i|j', 'mmd', base)).toBe('a-b-c-d-e-f-g-h-i-j.mmd');
  });

  it('trims spaces and leading dots', () => {
    expect(toFileName('  ..hidden  ', 'mmd', base)).toBe('hidden.mmd');
    expect(toFileName('.', 'mmd', base)).toBe(`${base}.mmd`);
  });
});
