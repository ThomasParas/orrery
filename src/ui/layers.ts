export interface Layers {
  orbits: boolean;
  labels: boolean;
  constellations: boolean;
  comets: boolean;
  belt: boolean;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const LAYERS_KEY = 'orrery.layers';

export const DEFAULT_LAYERS: Readonly<Layers> = {
  orbits: true,
  labels: true,
  constellations: true,
  comets: true,
  belt: true,
};

export function loadLayers(storage: StorageLike): Layers {
  const layers: Layers = { ...DEFAULT_LAYERS };
  try {
    const raw = storage.getItem(LAYERS_KEY);
    if (!raw) return layers;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return layers;
    const rec = parsed as Record<string, unknown>;
    for (const key of Object.keys(layers) as (keyof Layers)[]) {
      if (typeof rec[key] === 'boolean') layers[key] = rec[key];
    }
  } catch {
    return { ...DEFAULT_LAYERS };
  }
  return layers;
}

export function saveLayers(storage: StorageLike, layers: Layers): void {
  try {
    storage.setItem(LAYERS_KEY, JSON.stringify(layers));
  } catch {
    // Storage may be full or denied; layers simply won't persist.
  }
}
