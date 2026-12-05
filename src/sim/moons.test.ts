import { describe, expect, it } from 'vitest';
import states from '../../data/moon-states.json';
import { circularMoonOffset, type CircularMoon } from './moons';
import { angleDeg, cross, length, normalize, vec } from './vec';

const prograde: CircularMoon = { r0: vec(1, 0, 0), v0: vec(0, 1, 0), epochTt: 0, periodDays: 4 };

describe('circularMoonOffset', () => {
  it('is at the seed position at the epoch', () => {
    expect(circularMoonOffset(prograde, 0)).toEqual(vec(1, 0, 0));
  });

  it('moves a quarter turn toward the seed velocity after a quarter period', () => {
    const p = circularMoonOffset(prograde, 1);
    expect(angleDeg(p, vec(0, 1, 0))).toBeLessThan(1e-9);
  });

  it('runs retrograde when the seed velocity says so (Triton)', () => {
    const retro: CircularMoon = { ...prograde, v0: vec(0, -1, 0) };
    expect(angleDeg(circularMoonOffset(retro, 1), vec(0, -1, 0))).toBeLessThan(1e-9);
  });

  it('keeps the radius and the orbital plane', () => {
    const p = circularMoonOffset(prograde, 2.7);
    expect(length(p)).toBeCloseTo(1, 12);
    expect(p.z).toBeCloseTo(0, 12);
  });

  it('every fetched moon state is a usable seed', () => {
    const names = ['phobos', 'deimos', 'rhea', 'titan', 'iapetus', 'titania', 'oberon', 'triton', 'charon'];
    for (const name of names) {
      const s = (states.moons as Record<string, { x: number; y: number; z: number; vx: number; vy: number; vz: number }>)[name];
      expect(s, name).toBeDefined();
      expect(length(cross(normalize(vec(s.x, s.y, s.z)), normalize(vec(s.vx, s.vy, s.vz)))), name).toBeGreaterThan(0.9);
    }
  });
});
