import { describe, expect, it } from 'vitest';
import { DEFAULT_LAYERS, loadLayers, saveLayers, type StorageLike } from './layers';

function fake(initial: Record<string, string> = {}): StorageLike & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => void (data[k] = v),
  };
}

describe('layers', () => {
  it('defaults to all true', () => {
    expect(DEFAULT_LAYERS).toEqual({ orbits: true, labels: true, constellations: true, comets: true, belt: true });
    expect(loadLayers(fake())).toEqual(DEFAULT_LAYERS);
  });
  it('round-trips', () => {
    const s = fake();
    const l = { ...DEFAULT_LAYERS, labels: false, belt: false };
    saveLayers(s, l);
    expect(s.data['orrery.layers']).toBeDefined();
    expect(loadLayers(s)).toEqual(l);
  });
  it('tolerates corrupt JSON and wrong shapes', () => {
    expect(loadLayers(fake({ 'orrery.layers': '{nope' }))).toEqual(DEFAULT_LAYERS);
    expect(loadLayers(fake({ 'orrery.layers': 'null' }))).toEqual(DEFAULT_LAYERS);
    expect(loadLayers(fake({ 'orrery.layers': '{"orbits":"x","labels":false}' }))).toEqual({
      ...DEFAULT_LAYERS,
      labels: false,
    });
  });
  it('tolerates a throwing storage', () => {
    const bad: StorageLike = {
      getItem: () => { throw new Error('denied'); },
      setItem: () => { throw new Error('denied'); },
    };
    expect(loadLayers(bad)).toEqual(DEFAULT_LAYERS);
    expect(() => saveLayers(bad, DEFAULT_LAYERS)).not.toThrow();
  });
});
