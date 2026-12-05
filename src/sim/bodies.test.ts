import { describe, expect, it } from 'vitest';
import sbdb from '../../data/sbdb.json';
import states from '../../data/moon-states.json';
import { BODIES, bodyById } from './bodies';

describe('BODIES', () => {
  it('lists 33 bodies with unique ids', () => {
    expect(BODIES).toHaveLength(33);
    expect(new Set(BODIES.map((b) => b.id)).size).toBe(33);
  });

  it('gives every non-Sun body a parent listed before it', () => {
    BODIES.forEach((b, index) => {
      if (b.id === 'sun') {
        expect(b.parent).toBeNull();
        return;
      }
      const parentIndex = BODIES.findIndex((p) => p.id === b.parent);
      expect(parentIndex, b.id).toBeGreaterThanOrEqual(0);
      expect(parentIndex, b.id).toBeLessThan(index);
      expect(bodyById(b.parent!)).toBeDefined();
    });
  });

  it('backs every source with data', () => {
    for (const b of BODIES) {
      if (b.source.kind === 'kepler') expect((sbdb.bodies as Record<string, unknown>)[b.source.key], b.id).toBeDefined();
      if (b.source.kind === 'circular') expect((states.moons as Record<string, unknown>)[b.source.key], b.id).toBeDefined();
    }
  });

  it('gives every comet a visibility window, and nothing else one', () => {
    for (const b of BODIES) {
      expect(b.windowYears !== undefined, b.id).toBe(b.kind === 'comet');
    }
  });

  it('marks every description as a draft and keeps it short', () => {
    for (const b of BODIES) {
      expect(b.copyStatus, b.id).toBe('draft, awaiting review');
      expect(b.description.length, b.id).toBeGreaterThan(30);
      expect(b.description.length, b.id).toBeLessThan(260);
    }
  });

  it('uses #rrggbb tints and positive radii', () => {
    for (const b of BODIES) {
      expect(b.tint, b.id).toMatch(/^#[0-9a-f]{6}$/);
      expect(b.radiusKm, b.id).toBeGreaterThan(0);
    }
  });
});
