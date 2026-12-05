import { describe, expect, it } from 'vitest';
import { discoveryLine, formatDistance, formatPeriod, groupOf } from './format';
import { BODIES, bodyById as find } from '../sim/bodies';

const bodyById = (id: string) => {
  const b = find(id);
  if (!b) throw new Error(id);
  return b;
};

describe('formatDistance', () => {
  it('uses millions of miles', () => {
    expect(formatDistance(1)).toBe('93.0 million miles (1.00 AU)');
    expect(formatDistance(0.995)).toBe('92.5 million miles (0.995 AU)');
  });
  it('uses thousands of miles under 0.01 AU', () => {
    expect(formatDistance(0.00257)).toBe('238,900 miles (0.00257 AU)');
  });
  it('uses billions over 1,000 million miles', () => {
    expect(formatDistance(30.07)).toBe('2.80 billion miles (30.07 AU)');
    expect(formatDistance(29.98)).toBe('2.79 billion miles (29.98 AU)');
  });
});

describe('formatPeriod', () => {
  it('hours under 2 days', () => expect(formatPeriod(0.31891)).toBe('7.7 hours'));
  it('days under 400', () => expect(formatPeriod(87.969)).toBe('87.97 days'));
  it('years otherwise', () => expect(formatPeriod(4332.59)).toBe('11.86 years'));
});

describe('discoveryLine', () => {
  it('antiquity', () => expect(discoveryLine(bodyById('mars'))).toBe('Known since antiquity'));
  it('named discoverer', () =>
    expect(discoveryLine(bodyById('uranus'))).toBe('Discovered by William Herschel, 1781'));
});

describe('groupOf', () => {
  it('maps every body to a group', () => {
    expect(groupOf(bodyById('sun'))).toBe('The Sun');
    expect(groupOf(bodyById('earth'))).toBe('The Planets');
    expect(groupOf(bodyById('pluto'))).toBe('Dwarf Planets');
    expect(groupOf(bodyById('moon'))).toBe('Moons');
    for (const b of BODIES) expect(groupOf(b)).toBeTruthy();
    expect(BODIES.some((b) => groupOf(b) === 'Comets')).toBe(true);
    expect(BODIES.some((b) => groupOf(b) === 'The Minor Planets')).toBe(true);
  });
});
