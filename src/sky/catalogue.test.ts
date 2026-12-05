import { describe, expect, it } from 'vitest';
// Local data files, read through Vite's ?raw import (the project has no @types/node).
import bscText from '../../data/sky/bsc5.dat?raw';
import iauText from '../../data/sky/iau-csn.txt?raw';
import d3LinesText from '../../data/sky/constellations.lines.json?raw';
import d3NamesText from '../../data/sky/constellations.json?raw';
import {
  buildConstellations,
  buildStars,
  equatorialToEcliptic,
  packStars,
  parseBscLine,
  parseIauNames,
  type D3Lines,
  type D3Names,
} from './catalogue';

const bscLines = bscText.split('\n');
const lineFor = (hr: number): string => {
  const line = bscLines.find((l) => Number(l.slice(0, 4)) === hr);
  if (!line) throw new Error(`HR ${hr} not in bsc5.dat`);
  return line;
};
const d3Lines = JSON.parse(d3LinesText) as D3Lines;
const d3Names = JSON.parse(d3NamesText) as D3Names;
const names = parseIauNames(iauText);

describe('parseBscLine', () => {
  it('reads Sirius (HR 2491)', () => {
    const s = parseBscLine(lineFor(2491));
    expect(s).not.toBeNull();
    expect(s!.hr).toBe(2491);
    expect(s!.ra).toBeCloseTo(101.287, 3);
    expect(s!.dec).toBeCloseTo(-16.716, 3);
    expect(s!.vmag).toBe(-1.46);
  });

  it('reads Vega (HR 7001)', () => {
    const s = parseBscLine(lineFor(7001))!;
    expect(s.ra).toBeCloseTo(279.23, 2);
    expect(s.dec).toBeCloseTo(38.78, 2);
    expect(s.vmag).toBe(0.03);
  });

  it('skips records with a blank J2000 position', () => {
    const blank = bscLines.filter((l) => l.length > 0 && l.slice(75, 83).trim() === '');
    expect(blank.length).toBeGreaterThan(0);
    for (const l of blank) expect(parseBscLine(l)).toBeNull();
  });
});

describe('equatorialToEcliptic', () => {
  it('returns unit vectors', () => {
    const [x, y, z] = equatorialToEcliptic(123.4, -56.7);
    expect(Math.hypot(x, y, z)).toBeCloseTo(1, 12);
  });

  it('leaves the vernal equinox on +x', () => {
    const v = equatorialToEcliptic(0, 0);
    expect(v[0]).toBeCloseTo(1, 12);
    expect(v[1]).toBeCloseTo(0, 12);
    expect(v[2]).toBeCloseTo(0, 12);
  });

  it('tilts the celestial pole by the J2000 obliquity', () => {
    const v = equatorialToEcliptic(0, 90);
    expect(v[0]).toBeCloseTo(0, 12);
    expect(v[1]).toBeCloseTo(0.39778, 5);
    expect(v[2]).toBeCloseTo(0.91748, 5);
  });

  it('puts Regulus within half a degree of the ecliptic', () => {
    const s = parseBscLine(lineFor(3982))!;
    const [, , z] = equatorialToEcliptic(s.ra, s.dec);
    expect(Math.abs(z)).toBeLessThan(Math.sin((0.5 * Math.PI) / 180));
  });
});

describe('parseIauNames', () => {
  it('maps HR numbers to proper names', () => {
    expect(names.get(2491)).toBe('Sirius');
    expect(names.get(424)).toBe('Polaris');
    expect(names.get(7228)).toBe('Polaris Australis');
  });
});

describe('buildStars and packStars', () => {
  const stars = buildStars(bscLines, names, 6.5);

  it('keeps the naked-eye catalogue, brightest first', () => {
    expect(stars.length).toBeGreaterThan(8000);
    expect(stars.length).toBeLessThan(9200);
    for (let i = 1; i < stars.length; i++) {
      expect(stars[i]!.vmag).toBeGreaterThanOrEqual(stars[i - 1]!.vmag);
    }
    expect(stars[0]!.hr).toBe(2491);
    expect(stars.every((s) => s.vmag <= 6.5)).toBe(true);
  });

  it('packs compact JSON under 450 KB', () => {
    const packed = packStars(stars);
    expect(packed.v).toBe(1);
    expect(packed.stars.length).toBe(stars.length);
    const [x, y, z, mag, hr] = packed.stars[0]!;
    expect(hr).toBe(2491);
    expect(mag).toBe(-1.46);
    for (const c of [x, y, z]) expect(Math.round(c * 1e4) / 1e4).toBe(c);
    expect(Math.hypot(x, y, z)).toBeCloseTo(1, 3);
    for (const row of packed.stars) expect(Math.round(row[3] * 100) / 100).toBe(row[3]);
    expect(packed.names[2491]).toBe('Sirius');
    expect(packed.names[424]).toBe('Polaris');
    const json = JSON.stringify(packed);
    expect(json.length).toBeLessThan(450 * 1024);
  });
});

describe('buildConstellations', () => {
  const cons = buildConstellations(d3Lines, d3Names);

  it('returns one entry per d3-celestial feature, Serpens in two', () => {
    expect(cons.length).toBe(89);
    const ser = cons.filter((c) => c.id === 'Ser').map((c) => c.name);
    expect(ser).toEqual(['Serpens Caput', 'Serpens Cauda']);
    expect(cons.find((c) => c.id === 'Ori')!.name).toBe('Orion');
  });

  it('converts polylines to ecliptic unit vectors at 4 decimals', () => {
    const and = cons.find((c) => c.id === 'And')!;
    const first = d3Lines.features.find((f) => f.id === 'And')!.geometry.coordinates[0]!;
    expect(and.lines[0]!.length).toBe(first.length);
    const [ra, dec] = first[0]!;
    const want = equatorialToEcliptic(ra < 0 ? ra + 360 : ra, dec);
    const got = and.lines[0]![0]!;
    for (let k = 0; k < 3; k++) expect(got[k]).toBeCloseTo(want[k]!, 4);
    for (const c of cons)
      for (const line of c.lines)
        for (const p of line) {
          expect(Math.hypot(p[0], p[1], p[2])).toBeCloseTo(1, 3);
          for (const v of p) expect(Math.round(v * 1e4) / 1e4).toBe(v);
        }
  });

  it('handles negative d3 right ascensions', () => {
    // A point at RA -90 is RA 270: equatorial (0, -1, 0).
    const one = buildConstellations(
      { features: [{ id: 'X', geometry: { coordinates: [[[-90, 0], [0, 0]]] } }] },
      { features: [{ id: 'X', properties: { name: 'Test' } }] },
    );
    const want = equatorialToEcliptic(270, 0);
    expect(one[0]!.lines[0]![0]![1]).toBeCloseTo(want[1], 4);
    expect(one[0]!.lines[0]![0]![2]).toBeCloseTo(want[2], 4);
  });
});
