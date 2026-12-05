import { describe, expect, it } from 'vitest';
import fixtures from '../../data/horizons-fixtures.json';
import { constellationOf, galileanMoons, helio, makeTime, spinAxis, type HelioBody } from './ephemeris';
import { utFromTt } from './test-helpers';
import { angleDeg, length, vec } from './vec';

/**
 * Bounds in degrees by epoch. Astronomy Engine claims about 1 arcminute near the present.
 * Far epochs get looser bounds. A failure means: measure, and if the error is a real
 * model limit, record it in docs/DECISIONS.md and loosen by at most 1.5x the measured value.
 */
const BOUND: Record<string, number> = {
  'AD 1600': 1 / 60, J2000: 1 / 60, '2026-12-05': 1 / 60,
  'AD 1000': 0.05, 'AD 3000': 0.05, '3000 BC': 0.2,
};
/**
 * Per-body overrides at far epochs where the model limit exceeds the epoch bound.
 * Each is 1.5x the measured error (angle in degrees, distance as a fraction); see docs/DECISIONS.md.
 */
const OVERRIDE: Record<string, { angle: number; distance: number }> = {
  'Jupiter@3000 BC': { angle: 0.455, distance: 2.7e-3 },   // measured 0.3028°, 1.79e-3
  'Saturn@3000 BC': { angle: 0.343, distance: 5.1e-3 },    // measured 0.2281°, 3.40e-3
  'Pluto@3000 BC': { angle: 1.03, distance: 6.5e-3 },      // measured 0.6844°, 4.28e-3
};
const BODIES: HelioBody[] = ['Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto', 'Moon'];

describe('helio() against JPL Horizons', () => {
  for (const body of BODIES) {
    const samples = (fixtures.bodies as Record<string, { label: string; jdTdb: number; x: number; y: number; z: number }[]>)[body] ?? [];
    for (const s of samples) {
      it(`${body} at ${s.label}`, () => {
        const p = helio(body, makeTime(utFromTt(s.jdTdb - 2451545)));
        const truth = vec(s.x, s.y, s.z);
        const override = OVERRIDE[`${body}@${s.label}`];
        expect(angleDeg(p, truth)).toBeLessThan(override?.angle ?? BOUND[s.label]);
        expect(Math.abs(length(p) / length(truth) - 1)).toBeLessThan(override?.distance ?? 1e-3);
      });
    }
  }

  it('has fixtures for every body at J2000 and 2026', () => {
    for (const body of BODIES) {
      const labels = ((fixtures.bodies as Record<string, { label: string }[]>)[body] ?? []).map((s) => s.label);
      expect(labels, body).toEqual(expect.arrayContaining(['J2000', '2026-12-05']));
    }
  });
});

describe('galileanMoons()', () => {
  it('places all four within 0.013 AU of Jupiter, in order of distance', () => {
    const time = makeTime(9835);
    const jupiter = helio('Jupiter', time);
    const moons = galileanMoons(time);
    const distances = (['io', 'europa', 'ganymede', 'callisto'] as const).map((m) => {
      const o = moons[m];
      return length(vec(o.x - jupiter.x, o.y - jupiter.y, o.z - jupiter.z));
    });
    expect(distances.every((dist) => dist > 0.002 && dist < 0.013)).toBe(true);
    expect([...distances].sort((a, b) => a - b)).toEqual(distances);
  });
});

describe('spinAxis()', () => {
  it("gives Earth's north pole 23.4° from the ecliptic pole", () => {
    const axis = spinAxis('Earth', makeTime(0));
    expect(angleDeg(axis.north, vec(0, 0, 1))).toBeCloseTo(23.44, 1);
  });

  it('gives Uranus an axis lying almost in the ecliptic (it rolls on its side)', () => {
    // IAU (WGCCRE 2015) "north" is the pole on the north side of the invariable plane, so
    // retrograde rotators (Venus, Uranus, Pluto) have a decreasing spin angle instead of a
    // flipped pole. Uranus's IAU north is about 82° from the ecliptic pole; its
    // right-hand-rule spin pole is the opposite one, about 98° away.
    const axis = spinAxis('Uranus', makeTime(0));
    expect(angleDeg(axis.north, vec(0, 0, 1))).toBeCloseTo(82.2, 0);
    expect(angleDeg(vec(-axis.north.x, -axis.north.y, -axis.north.z), vec(0, 0, 1))).toBeGreaterThan(90);
    expect(spinAxis('Uranus', makeTime(0.25)).spinDeg).toBeLessThan(axis.spinDeg);
  });
});

describe('constellationOf()', () => {
  it('names the constellation behind a body as seen from Earth', () => {
    const time = makeTime(0);
    const earth = helio('Earth', time);
    // At J2000 (1 Jan) the Sun stands in Sagittarius.
    expect(constellationOf(vec(-earth.x, -earth.y, -earth.z)).name).toBe('Sagittarius');
  });
});

describe('Pluto before AD 1', () => {
  it('is fast: no step-by-step integration from year 0 on every call', () => {
    const start = performance.now();
    for (let i = 0; i < 20; i++) helio('Pluto', makeTime(-1826210 + i * 3.7));
    expect((performance.now() - start) / 20).toBeLessThan(1);
  });

  it('joins Astronomy Engine smoothly at the start of its own table', () => {
    const tt = -730000;
    const before = helio('Pluto', makeTime(utFromTt(tt - 0.01)));
    const after = helio('Pluto', makeTime(utFromTt(tt + 0.01)));
    expect(angleDeg(before, after)).toBeLessThan(0.01);
  });
});
