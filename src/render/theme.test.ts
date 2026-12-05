import { describe, expect, it } from 'vitest';
import { NIGHT, PARCHMENT } from './palette';
import { paletteFor, readTheme, toggleLabel, toggled, writeTheme } from './theme';

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    data,
  };
}

describe('readTheme', () => {
  it('maps the site value "light" to parchment', () => {
    expect(readTheme(memoryStorage({ theme: 'light' }))).toBe('parchment');
  });

  it('maps "dark", nothing stored, or anything unknown to night (the site default)', () => {
    expect(readTheme(memoryStorage({ theme: 'dark' }))).toBe('night');
    expect(readTheme(memoryStorage())).toBe('night');
    expect(readTheme(memoryStorage({ theme: 'sepia' }))).toBe('night');
  });

  it('falls back to night when storage throws (private mode)', () => {
    const broken = { getItem: () => { throw new Error('denied'); }, setItem: () => {} };
    expect(readTheme(broken)).toBe('night');
  });
});

describe('writeTheme', () => {
  it('writes the site values', () => {
    const s = memoryStorage();
    writeTheme(s, 'parchment');
    expect(s.data.get('theme')).toBe('light');
    writeTheme(s, 'night');
    expect(s.data.get('theme')).toBe('dark');
  });

  it('ignores storage that throws', () => {
    const broken = { getItem: () => null, setItem: () => { throw new Error('full'); } };
    expect(() => writeTheme(broken, 'night')).not.toThrow();
  });
});

describe('toggle helpers', () => {
  it('labels the toggle with where it goes, in the site wording', () => {
    expect(toggleLabel('night')).toBe('Praise the Sun');
    expect(toggleLabel('parchment')).toBe('Hail the Moon');
  });

  it('flips the theme', () => {
    expect(toggled('night')).toBe('parchment');
    expect(toggled('parchment')).toBe('night');
  });

  it('gives each theme its palette', () => {
    expect(paletteFor('parchment')).toBe(PARCHMENT);
    expect(paletteFor('night')).toBe(NIGHT);
  });
});
