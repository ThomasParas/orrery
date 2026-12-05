import { describe, expect, it } from 'vitest';
import { distanceToSegment, pickSky } from './sky-pick';

describe('distanceToSegment', () => {
  it('measures to the nearest point of the segment, ends included', () => {
    expect(distanceToSegment(5, 3, 0, 0, 10, 0)).toBe(3);
    expect(distanceToSegment(-4, 3, 0, 0, 10, 0)).toBe(5);
    expect(distanceToSegment(13, 4, 0, 0, 10, 0)).toBe(5);
    expect(distanceToSegment(1, 1, 2, 2, 2, 2)).toBeCloseTo(Math.SQRT2, 12);
  });
});

describe('pickSky', () => {
  const stars = [
    { index: 0, x: 100, y: 100 },
    { index: 1, x: 108, y: 100 },
  ];
  const segments = [{ index: 7, ax: 0, ay: 200, bx: 400, by: 200 }];

  it('picks the nearest star within 12 px', () => {
    expect(pickSky(stars, segments, 106, 101)).toEqual({ kind: 'star', index: 1 });
    expect(pickSky(stars, segments, 100, 111)).toEqual({ kind: 'star', index: 0 });
    expect(pickSky(stars, segments, 100, 113)).toBe(null);
  });
  it('falls back to a constellation line within 8 px', () => {
    expect(pickSky(stars, segments, 250, 207)).toEqual({ kind: 'constellation', index: 7 });
    expect(pickSky(stars, segments, 250, 209)).toBe(null);
  });
  it('prefers a star to a line when both are near', () => {
    const near = [{ index: 3, x: 250, y: 195 }];
    expect(pickSky(near, segments, 250, 200)).toEqual({ kind: 'star', index: 3 });
  });
});
