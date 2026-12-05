import { describe, expect, it } from 'vitest';
import { NIGHT, PARCHMENT, hexToRgb, mixPalette } from './palette';

describe('hexToRgb', () => {
  it('converts a 6-digit hex colour to 0..1 sRGB components', () => {
    expect(hexToRgb('#ff8000')).toEqual([1, 128 / 255, 0]);
  });

  it('accepts upper case', () => {
    expect(hexToRgb('#FFFFFF')).toEqual([1, 1, 1]);
  });

  it('rejects anything but #rrggbb', () => {
    expect(() => hexToRgb('#fff')).toThrow('#rrggbb');
    expect(() => hexToRgb('red')).toThrow('#rrggbb');
  });
});

describe('mixPalette', () => {
  it('returns the first palette at t = 0 and the second at t = 1', () => {
    expect(mixPalette(PARCHMENT, NIGHT, 0)).toEqual(PARCHMENT);
    expect(mixPalette(PARCHMENT, NIGHT, 1)).toEqual(NIGHT);
  });

  it('interpolates every field linearly', () => {
    const mid = mixPalette(PARCHMENT, NIGHT, 0.5);
    expect(mid.polarity).toBeCloseTo(0.5);
    expect(mid.paper[0]).toBeCloseTo((PARCHMENT.paper[0] + NIGHT.paper[0]) / 2);
    expect(mid.washOpacity).toBeCloseTo((PARCHMENT.washOpacity + NIGHT.washOpacity) / 2);
  });

  it('clamps t to 0..1', () => {
    expect(mixPalette(PARCHMENT, NIGHT, -2)).toEqual(PARCHMENT);
    expect(mixPalette(PARCHMENT, NIGHT, 7)).toEqual(NIGHT);
  });
});

describe('palettes', () => {
  it('parchment draws dark ink on light paper; night draws light lines on dark ground', () => {
    expect(PARCHMENT.polarity).toBe(0);
    expect(NIGHT.polarity).toBe(1);
    const lum = (c: readonly number[]) => c[0] + c[1] + c[2];
    expect(lum(PARCHMENT.paper)).toBeGreaterThan(lum(PARCHMENT.ink));
    expect(lum(NIGHT.paper)).toBeLessThan(lum(NIGHT.ink));
  });
});
