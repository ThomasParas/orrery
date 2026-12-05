import { describe, expect, it } from 'vitest';
import fixtures from '../../data/horizons-fixtures.json';
import sbdb from '../../data/sbdb.json';
import { elementsFromState, keplerPosition, periodDays, type OrbitalElements } from './kepler';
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

describe('elementsFromState', () => {
  const vesta = sbdb.bodies.vesta as OrbitalElements;
  const velocityAt = (el: OrbitalElements, jd: number) => {
    const h = 0.01; // smaller steps amplify the solver's 1e-14 position noise
    const a = keplerPosition(el, jd - h);
    const b = keplerPosition(el, jd + h);
    return vec((b.x - a.x) / (2 * h), (b.y - a.y) / (2 * h), (b.z - a.z) / (2 * h));
  };

  it('recovers an orbit from a position and velocity, so propagation matches', () => {
    for (const el of [vesta, sbdb.bodies.halley as OrbitalElements, sbdb.bodies.encke as OrbitalElements]) {
      const jd = el.tpJd + 123.4;
      const back = elementsFromState(keplerPosition(el, jd), velocityAt(el, jd), jd);
      expect(back.e).toBeCloseTo(el.e, 6);
      expect(back.q).toBeCloseTo(el.q, 6);
      for (const dt of [-3000, 0, 700, 5000]) {
        const want = keplerPosition(el, jd + dt);
        const got = keplerPosition(back, jd + dt);
        expect(length(vec(got.x - want.x, got.y - want.y, got.z - want.z)) / length(want)).toBeLessThan(1e-5);
      }
    }
  });
});
