import { describe, expect, it } from 'vitest';
import { BODIES } from './bodies';
import { DISTANCE_K, ECLIPTIC_RING_RADIUS, diagramDistance, diagramPosition, drawnRadius, moonOffset } from './scale';
import { computeSystem } from './system';
import { angleDeg, length, sub, vec } from './vec';

describe('scale', () => {
  it('compresses distance by a square root and keeps direction exactly', () => {
    const p = vec(4, 0, 0);
    expect(diagramPosition(p)).toEqual(vec(2 * DISTANCE_K, 0, 0));
    const q = vec(1.2, -3.4, 0.5);
    expect(angleDeg(diagramPosition(q), q)).toBeLessThan(1e-9);
    expect(diagramDistance(1)).toBe(DISTANCE_K);
  });

  it('keeps the order of distances', () => {
    const distances = [0.39, 0.72, 1, 1.52, 5.2, 9.5, 19.2, 30, 49];
    const scaled = distances.map(diagramDistance);
    expect([...scaled].sort((a, b) => a - b)).toEqual(scaled);
  });

  it('puts the ecliptic ring outside Pluto at aphelion', () => {
    expect(ECLIPTIC_RING_RADIUS).toBeGreaterThan(diagramDistance(49.3));
  });

  it('draws bigger bodies bigger, with a floor for the smallest', () => {
    expect(drawnRadius(69911)).toBeGreaterThan(drawnRadius(6371));
    expect(drawnRadius(6.2)).toBe(0.03);
    expect(drawnRadius(695700, true)).toBe(0.9);
  });

  it('sets every moon clear of its drawn parent and in its true order', () => {
    const state = computeSystem(9835);
    const byParent = new Map<string, { id: string; trueDist: number; drawn: number }[]>();
    for (const b of BODIES.filter((x) => x.kind === 'moon')) {
      const parent = BODIES.find((p) => p.id === b.parent)!;
      const offset = sub(state.bodies.get(b.id)!.helio!, state.bodies.get(parent.id)!.helio!);
      const drawn = length(moonOffset(offset, parent.radiusKm));
      expect(drawn, b.id).toBeGreaterThan(drawnRadius(parent.radiusKm) + drawnRadius(b.radiusKm));
      const list = byParent.get(parent.id) ?? [];
      list.push({ id: b.id, trueDist: length(offset), drawn });
      byParent.set(parent.id, list);
    }
    for (const list of byParent.values()) {
      const byTrue = [...list].sort((a, b) => a.trueDist - b.trueDist).map((m) => m.id);
      const byDrawn = [...list].sort((a, b) => a.drawn - b.drawn).map((m) => m.id);
      expect(byDrawn).toEqual(byTrue);
    }
  });

  it("keeps the Moon's drawn orbit well inside the gap to Venus and Mars", () => {
    const moonDrawn = drawnRadius(6371) * (1 + 0.5 * Math.sqrt(384400 / 6371));
    expect(moonDrawn).toBeLessThan((diagramDistance(1) - diagramDistance(0.72)) / 2);
  });
});
