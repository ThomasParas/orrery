import { describe, expect, it } from 'vitest';
import sbdb from '../../data/sbdb.json';
import { BODIES } from './bodies';
import { computeSystem } from './system';
import { length, sub } from './vec';

describe('computeSystem', () => {
  const now = computeSystem(9835); // 2026-12-05 12:00 UT

  it('returns a state for every body', () => {
    expect(now.bodies.size).toBe(BODIES.length);
  });

  it('puts the Sun at the origin and Earth about 1 AU out', () => {
    expect(now.bodies.get('sun')!.helio).toEqual({ x: 0, y: 0, z: 0 });
    expect(length(now.bodies.get('earth')!.helio!)).toBeCloseTo(0.985, 1);
  });

  it('keeps every moon close to its parent', () => {
    for (const b of BODIES.filter((x) => x.kind === 'moon')) {
      const moon = now.bodies.get(b.id)!.helio!;
      const parent = now.bodies.get(b.parent!)!.helio!;
      expect(length(sub(moon, parent)), b.id).toBeLessThan(0.03);
    }
  });

  it('hides a comet outside its window and shows it inside', () => {
    const halley = sbdb.bodies.halley;
    const epochUt = halley.epochJd - 2451545;
    expect(computeSystem(epochUt).bodies.get('halley')!.helio).not.toBeNull();
    expect(computeSystem(epochUt + 300 * 365.25).bodies.get('halley')!.helio).toBeNull();
    expect(computeSystem(epochUt - 300 * 365.25).bodies.get('halley')!.hiddenReason).toMatch(/before|after/);
  });

  it('gives spin axes for the Sun, the planets, Pluto and the Moon', () => {
    for (const id of ['sun', 'mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto', 'moon']) {
      expect(now.bodies.get(id)!.spin, id).not.toBeNull();
    }
  });

  it('works at both ends of the range', () => {
    for (const ut of [-1826210, 365242]) {
      const s = computeSystem(ut);
      expect(length(s.bodies.get('neptune')!.helio!)).toBeGreaterThan(29);
    }
  });

  it('computes all 33 bodies in well under a frame', () => {
    const start = performance.now();
    for (let i = 0; i < 20; i++) computeSystem(9835 + i * 0.37);
    expect((performance.now() - start) / 20).toBeLessThan(8);
  });
});

describe('computeSystem far from the present (review)', () => {
  it('stays fast at 3000 BC', () => {
    computeSystem(-1826210);
    const start = performance.now();
    for (let i = 0; i < 10; i++) computeSystem(-1826210 + i * 3.7);
    expect((performance.now() - start) / 10).toBeLessThan(8);
  });
});
