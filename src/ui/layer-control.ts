import type { AsteroidBelt } from '../render/asteroid-belt';
import type { Orbits } from '../render/orbits';
import type { Sky } from '../render/sky';
import type { SolarSystem } from '../render/solar-system';
import { loadLayers, saveLayers, type Layers, type StorageLike } from './layers';

export interface LayerControl {
  /** The current settings (read-only view; change them with `set`). */
  readonly layers: Readonly<Layers>;
  set(key: keyof Layers, on: boolean): void;
  onChange(handler: (layers: Readonly<Layers>) => void): () => void;
  /** Once per frame, after solar.update and orbits.update (which reset comet visibility). */
  applyFrame(): void;
}

export interface LayerTargets {
  solar: SolarSystem;
  orbits: Orbits;
  belt: AsteroidBelt;
  sky: Sky;
}

/**
 * The five layer toggles (spec §7), persisted under `orrery.layers`. Orbits, the belt and
 * the constellation lines are switched by `.visible`; comets are re-hidden every frame
 * because the solar system and orbits set their visibility from the comet windows.
 * Labels are read by the labels module (Plan 4, Task 5) from `layers.labels`.
 */
export function createLayerControl(targets: LayerTargets, storage: StorageLike): LayerControl {
  const { solar, orbits, belt, sky } = targets;
  const layers = loadLayers(storage);
  const handlers = new Set<(l: Readonly<Layers>) => void>();
  let skyReady = false;

  function apply(): void {
    orbits.visible = layers.orbits;
    belt.visible = layers.belt;
    // The sky makes its lines visible when they load: apply only after that.
    if (skyReady) sky.lineLayer.visible = layers.constellations;
  }
  void sky.ready.then(() => {
    skyReady = true;
    apply();
  });
  apply();

  return {
    get layers() {
      return layers;
    },
    set(key, on) {
      if (layers[key] === on) return;
      layers[key] = on;
      saveLayers(storage, layers);
      apply();
      for (const h of handlers) h(layers);
    },
    onChange(handler) {
      handlers.add(handler);
      return () => handlers.delete(handler);
    },
    applyFrame() {
      if (layers.comets) return;
      for (const view of solar.bodies.values()) {
        if (view.info.kind !== 'comet') continue;
        view.object.visible = false;
        const line = orbits.lines.get(view.info.id);
        if (line) line.visible = false;
      }
    },
  };
}
