import { describe, expect, it } from 'vitest';
import { pickNearest, type ScreenPoint } from './pick';

const pt = (id: string, x: number, y: number, depth = 10, radiusPx = 3): ScreenPoint => ({ id, x, y, depth, radiusPx });

describe('pickNearest', () => {
  it('picks the closest candidate', () => {
    expect(pickNearest([pt('a', 110, 100), pt('b', 104, 100), pt('c', 90, 100)], 100, 100)).toBe('b');
  });
  it('ignores candidates beyond 20 px', () => {
    expect(pickNearest([pt('a', 121, 100)], 100, 100)).toBeNull();
    expect(pickNearest([pt('a', 119, 100)], 100, 100)).toBe('a');
    expect(pickNearest([], 100, 100)).toBeNull();
  });
  it("picks a large body anywhere on its own disc", () => {
    expect(pickNearest([pt('jupiter', 160, 100, 10, 80)], 100, 100)).toBe('jupiter');
    expect(pickNearest([pt('jupiter', 190, 100, 10, 80)], 100, 100)).toBeNull();
  });
  it('lets a tiny moon 15 px away beat a planet 40 px away', () => {
    expect(pickNearest([pt('planet', 140, 100, 10, 45), pt('moon', 115, 100, 10, 1)], 100, 100)).toBe('moon');
  });
  it('breaks exact ties by the nearer depth', () => {
    expect(pickNearest([pt('far', 105, 100, 20), pt('near', 95, 100, 5)], 100, 100)).toBe('near');
    expect(pickNearest([pt('near', 95, 100, 5), pt('far', 105, 100, 20)], 100, 100)).toBe('near');
  });
  it('never picks points behind the camera', () => {
    expect(pickNearest([pt('behind', 100, 100, 0), pt('behind2', 101, 100, -3)], 100, 100)).toBeNull();
  });
  it('honours a custom radius', () => {
    expect(pickNearest([pt('a', 130, 100)], 100, 100, 40)).toBe('a');
  });
});
