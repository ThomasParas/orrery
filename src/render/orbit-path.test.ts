import { describe, expect, it } from 'vitest';
import sbdb from '../../data/sbdb.json';
import { bodyById } from '../sim/bodies';
import type { OrbitalElements } from '../sim/kepler';
import { circularMoonOffset } from '../sim/moons';
import { diagramDistance, ECLIPTIC_RING_RADIUS } from '../sim/scale';
import { length, sub, vec } from '../sim/vec';
import { keplerOrbitPath, moonOrbitPath, planetOrbitPath } from './orbit-path';

const ELEMENTS = sbdb.bodies as Record<string, OrbitalElements>;
const UT_2026 = 9834.5;

describe('planetOrbitPath', () => {
  it("draws Earth's orbit as a closed loop at diagram distance 10", () => {
    const path = planetOrbitPath(bodyById('earth')!, UT_2026);
    expect(path).toHaveLength(256);
    const ten = diagramDistance(1);
    for (const p of path) expect(Math.abs(length(p) - ten) / ten).toBeLessThan(0.01);
    expect(length(sub(path[0], path[path.length - 1]))).toBeLessThan(0.5);
  });
  it('honours the sample count', () => {
    expect(planetOrbitPath(bodyById('mars')!, UT_2026, 64)).toHaveLength(64);
  });
});

describe('keplerOrbitPath', () => {
  const limit = ECLIPTIC_RING_RADIUS * 1.05;

  it("keeps Halley's whole orbit within 1.05 × the ring", () => {
    const segments = keplerOrbitPath(ELEMENTS.halley);
    expect(segments.length).toBeGreaterThan(0);
    for (const s of segments) {
      expect(s.points).toHaveLength(s.alpha.length);
      for (const p of s.points) expect(length(p)).toBeLessThanOrEqual(limit + 1e-9);
    }
  });

  it('cuts Hale–Bopp at the ring: at most 2 segments, alpha 0 at the cut ends', () => {
    const segments = keplerOrbitPath(ELEMENTS.haleBopp);
    expect(segments.length).toBeGreaterThan(0);
    expect(segments.length).toBeLessThanOrEqual(2);
    for (const s of segments) {
      expect(s.alpha[0]).toBeCloseTo(0, 6);
      expect(s.alpha[s.alpha.length - 1]).toBeCloseTo(0, 6);
      expect(Math.abs(length(s.points[0]) - limit)).toBeLessThan(1e-6);
      for (const p of s.points) expect(length(p)).toBeLessThanOrEqual(limit + 1e-9);
      // Full strength inside the ring.
      const inside = s.points.findIndex((p) => length(p) < ECLIPTIC_RING_RADIUS * 0.9);
      expect(s.alpha[inside]).toBe(1);
    }
  });

  it('samples by eccentric anomaly: dense at perihelion (Encke)', () => {
    const [s] = keplerOrbitPath(ELEMENTS.encke);
    const order = s.points.map((p, i) => ({ i, r: length(p) })).sort((a, b) => a.r - b.r);
    const a = s.points[order[0].i];
    const b = s.points[order[1].i];
    expect(length(sub(a, b))).toBeLessThan(0.5);
  });

  it('closes an orbit that stays inside the ring', () => {
    const segments = keplerOrbitPath(ELEMENTS.ceres);
    expect(segments).toHaveLength(1);
    const pts = segments[0].points;
    expect(length(sub(pts[0], pts[pts.length - 1]))).toBeLessThan(1e-6);
    expect(segments[0].alpha.every((x) => x === 1)).toBe(true);
  });
});

describe('moonOrbitPath', () => {
  it('draws a closed circle around the parent in diagram units', () => {
    const moon = { r0: vec(1e-3, 0, 0), v0: vec(0, 1, 0), epochTt: 0, periodDays: 2 };
    const path = moonOrbitPath((tt) => circularMoonOffset(moon, tt), 2, 0, 25_000);
    expect(path).toHaveLength(128);
    const r0 = length(path[0]);
    for (const p of path) expect(Math.abs(length(p) - r0)).toBeLessThan(1e-9);
    expect(length(sub(path[0], path[127]))).toBeLessThan(1e-6);
  });
});
