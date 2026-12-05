import { describe, expect, it } from 'vitest';
import fixtures from '../../data/horizons-fixtures.json';
import sbdb from '../../data/sbdb.json';
import { keplerPosition, periodDays, type OrbitalElements } from './kepler';
import { angleDeg, length, vec } from './vec';

const circle: OrbitalElements = { e: 0, q: 1, i: 0, node: 0, peri: 0, tpJd: 2451545 };

describe('keplerPosition', () => {
  it('puts a circular orbit at q along +x at perihelion and 90° on after a quarter period', () => {
    const p0 = keplerPosition(circle, 2451545);
    expect(p0.x).toBeCloseTo(1, 12);
    expect(p0.y).toBeCloseTo(0, 12);
    const p1 = keplerPosition(circle, 2451545 + periodDays(circle) / 4);
    expect(angleDeg(p1, vec(0, 1, 0))).toBeCloseTo(0, 8);
  });

  it('a 1 AU circular orbit has a period of one sidereal year', () => {
    expect(periodDays(circle)).toBeCloseTo(365.2569, 2);
  });

  it('is at q at perihelion and Q = q(1+e)/(1-e) half a period later, even for Hale–Bopp', () => {
    for (const body of Object.values(sbdb.bodies)) {
      const el = body as OrbitalElements;
      expect(length(keplerPosition(el, el.tpJd))).toBeCloseTo(el.q, 9);
      const aphelion = (el.q * (1 + el.e)) / (1 - el.e);
      expect(length(keplerPosition(el, el.tpJd + periodDays(el) / 2)) / aphelion).toBeCloseTo(1, 9);
    }
  });

  it('matches Horizons for Vesta near the elements epoch (within 0.05°)', () => {
    const vesta = sbdb.bodies.vesta as OrbitalElements;
    const sample = fixtures.bodies.vesta.find((s) => s.label === '2026-12-05');
    expect(sample).toBeDefined();
    const p = keplerPosition(vesta, sample!.jdTdb);
    expect(angleDeg(p, vec(sample!.x, sample!.y, sample!.z))).toBeLessThan(0.05);
  });

  // Measured 1.274° (2026-12-05 elements vs Horizons at J2000); bound is 1.5x that. See docs/DECISIONS.md.
  it('stays within 1.91° of Horizons for Vesta 27 years from the epoch', () => {
    const vesta = sbdb.bodies.vesta as OrbitalElements;
    const sample = fixtures.bodies.vesta.find((s) => s.label === 'J2000');
    const p = keplerPosition(vesta, sample!.jdTdb);
    expect(angleDeg(p, vec(sample!.x, sample!.y, sample!.z))).toBeLessThan(1.91);
  });
});
