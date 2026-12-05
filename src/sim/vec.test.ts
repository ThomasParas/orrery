import { describe, expect, it } from 'vitest';
import { add, angleDeg, cross, dot, length, normalize, rotateAbout, scale, sub, vec } from './vec';

describe('vec', () => {
  it('adds, subtracts and scales', () => {
    expect(add(vec(1, 2, 3), vec(1, 1, 1))).toEqual(vec(2, 3, 4));
    expect(sub(vec(1, 2, 3), vec(1, 1, 1))).toEqual(vec(0, 1, 2));
    expect(scale(vec(1, -2, 3), 2)).toEqual(vec(2, -4, 6));
  });

  it('measures length, dot and cross', () => {
    expect(length(vec(3, 4, 12))).toBe(13);
    expect(dot(vec(1, 2, 3), vec(4, 5, 6))).toBe(32);
    expect(cross(vec(1, 0, 0), vec(0, 1, 0))).toEqual(vec(0, 0, 1));
  });

  it('normalizes, leaving the zero vector alone', () => {
    expect(length(normalize(vec(3, 4, 0)))).toBeCloseTo(1, 12);
    expect(normalize(vec(0, 0, 0))).toEqual(vec(0, 0, 0));
  });

  it('measures the angle between two vectors in degrees', () => {
    expect(angleDeg(vec(1, 0, 0), vec(0, 2, 0))).toBeCloseTo(90, 10);
    expect(angleDeg(vec(1, 0, 0), vec(1, 1e-9, 0))).toBeCloseTo(0, 6);
  });

  it('rotates about an axis by the right-hand rule', () => {
    const r = rotateAbout(vec(1, 0, 0), vec(0, 0, 1), Math.PI / 2);
    expect(r.x).toBeCloseTo(0, 12);
    expect(r.y).toBeCloseTo(1, 12);
    expect(r.z).toBeCloseTo(0, 12);
  });
});
