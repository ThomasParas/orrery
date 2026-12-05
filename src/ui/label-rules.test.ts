import { describe, expect, it } from 'vitest';
import { bodyById } from '../sim/bodies';
import { labelPriority, WIDE_VIEW_DISTANCE, MOON_PARENT_PX } from './label-rules';

const info = (id: string) => bodyById(id)!;
const ctx = (o: Partial<Parameters<typeof labelPriority>[1]> = {}) => ({
  selectedId: null, cameraDistance: 20, parentRadiusPx: 0, ...o,
});

describe('labelPriority', () => {
  it('ranks the Sun and planets 3, dwarfs, minor planets and comets 2, moons 1', () => {
    expect(Math.floor(labelPriority(info('sun'), ctx())!)).toBe(3);
    expect(labelPriority(info('jupiter'), ctx())).toBe(3);
    expect(labelPriority(info('pluto'), ctx())).toBe(2);
    expect(labelPriority(info('ceres'), ctx())).toBe(2);
    expect(labelPriority(info('halley'), ctx())).toBe(2);
    expect(labelPriority(info('io'), ctx({ parentRadiusPx: MOON_PARENT_PX + 1 }))).toBe(1);
  });
  it('the Sun wins a tie with a planet', () => {
    expect(labelPriority(info('sun'), ctx())!).toBeGreaterThan(labelPriority(info('mercury'), ctx())!);
    expect(labelPriority(info('sun'), ctx())!).toBeLessThan(4);
  });
  it('the wide view shows only priority 3', () => {
    const far = ctx({ cameraDistance: WIDE_VIEW_DISTANCE + 1 });
    expect(labelPriority(info('saturn'), far)).toBe(3);
    expect(labelPriority(info('pluto'), far)).toBeNull();
    expect(labelPriority(info('halley'), far)).toBeNull();
    expect(labelPriority(info('moon'), { ...far, parentRadiusPx: 100 })).toBeNull();
  });
  it('moons wait until their planet is drawn larger than the threshold', () => {
    expect(labelPriority(info('io'), ctx({ parentRadiusPx: MOON_PARENT_PX }))).toBeNull();
    expect(labelPriority(info('io'), ctx({ parentRadiusPx: MOON_PARENT_PX + 0.5 }))).toBe(1);
  });
  it('the selected body always shows, at priority 10', () => {
    expect(labelPriority(info('io'), ctx({ selectedId: 'io', cameraDistance: 500 }))).toBe(10);
    expect(labelPriority(info('jupiter'), ctx({ selectedId: 'jupiter' }))).toBe(10);
  });
});
