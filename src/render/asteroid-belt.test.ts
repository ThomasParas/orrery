import { describe, expect, it } from 'vitest';
import { generateRocks } from './asteroid-belt';

describe('generateRocks', () => {
  const rocks = generateRocks(3000);
  it('is deterministic and stays in the main belt', () => {
    expect(generateRocks(3000)).toEqual(rocks);
    for (const r of rocks) {
      expect(r.a).toBeGreaterThanOrEqual(2.1);
      expect(r.a).toBeLessThanOrEqual(3.3);
      expect(r.e).toBeLessThanOrEqual(0.2);
      expect(r.i).toBeLessThanOrEqual((15 * Math.PI) / 180);
    }
  });
  it('thins the Kirkwood gaps', () => {
    const near = (g: number) => rocks.filter((r) => Math.abs(r.a - g) <= 0.03).length;
    const expected = (3000 * 0.06) / 1.2;   // uniform density without thinning
    for (const g of [2.5, 2.82, 2.95]) expect(near(g)).toBeLessThan(expected * 0.5);
  });
});
