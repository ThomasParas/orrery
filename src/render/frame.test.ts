import { describe, expect, it } from 'vitest';
import { toThree } from './frame';
import { vec } from '../sim/vec';

describe('toThree', () => {
  it('maps the ecliptic plane to XZ and ecliptic north to +Y', () => {
    expect(toThree(vec(1, 0, 0)).toArray()).toEqual([1, 0, -0]);
    expect(toThree(vec(0, 1, 0)).toArray()).toEqual([0, 0, -1]);
    expect(toThree(vec(0, 0, 1)).toArray()).toEqual([0, 1, -0]);
  });
  it('is right-handed: x × y = z survives the mapping', () => {
    const x = toThree(vec(1, 0, 0)), y = toThree(vec(0, 1, 0)), z = toThree(vec(0, 0, 1));
    expect(x.clone().cross(y).distanceTo(z)).toBeLessThan(1e-12);
  });
});
