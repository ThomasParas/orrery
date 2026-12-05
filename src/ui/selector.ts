import * as THREE from 'three';
import type { Rig } from '../camera/rig';
import { fromThree } from '../render/frame';
import { SKY_RADIUS, type Sky, type SkyStar } from '../render/sky';
import type { BodyView, SolarSystem } from '../render/solar-system';
import { bodyById } from '../sim/bodies';
import type { SystemState } from '../sim/system';
import { mountCard, type Card, type CardFollow } from './card';
import { bodyCard, constellationCard, starCard, type CardModel } from './card-model';
import type { Keys } from './keys';
import { clear, follow, onBodyHidden, release, select, type Selection } from './selection';
import { pickSky, type ScreenSegment, type ScreenStar } from './sky-pick';

/** Stars fainter than this are not pickable (spec: keep the projection cheap). */
const PICKABLE_MAG = 4.5;
const CARD_REFRESH_MS = 250;
/** Within this many radii the Follow button follows from where the camera is; farther, it glides in. */
const NEAR_RADII = 30;

export interface SelectorDeps {
  rig: Rig;
  solar: SolarSystem;
  sky: Sky;
  camera: THREE.PerspectiveCamera;
  canvas: HTMLCanvasElement;
  keys: Keys;
  /** The latest computed state (the frame loop's). */
  state(): SystemState;
}

export interface Selector {
  readonly selection: Selection;
  readonly card: Card;
  selectBody(id: string): void;
  /** `index` into `sky.stars`. */
  selectStar(index: number): void;
  /** `index` into `sky.constellations` (the two halves of Serpens share the id "Ser"). */
  selectConstellation(index: number): void;
  /** Close the card and release the follow; the camera stays where it is. */
  close(): void;
  /** Close the card and fly back to the whole instrument. */
  home(): void;
  /** Subscribe to selection changes; returns an unsubscribe. */
  onChange(handler: (selection: Selection) => void): () => void;
  /** Once per frame, after the scene and rig have updated. */
  update(): void;
}

/**
 * The selection (spec §4: the UI changes only the clock and the selection). Owns the
 * selection state, the info card, and click routing: the rig picks bodies within 20 px;
 * a miss tries stars within 12 px, then constellation lines within 8 px.
 */
export function mountSelection(root: HTMLElement, deps: SelectorDeps): Selector {
  const { rig, solar, sky, camera, canvas, keys } = deps;
  let selection: Selection = clear();
  /** For a constellation selection: its index into sky.constellations (Selection keeps the IAU id). */
  let constellationIndex = -1;
  const starsByHr = new Map<number, SkyStar>();
  const handlers = new Set<(s: Selection) => void>();
  let lastRefresh = -Infinity;

  const card = mountCard(root, {
    onFollow: () => followSelected(),
    onRelease: () => {
      rig.release();
      set(release(selection));
    },
    onClose: () => selector.close(),
  });

  function set(next: Selection): void {
    selection = next;
    lastRefresh = -Infinity;
    for (const h of handlers) h(selection);
    refresh(performance.now());
  }

  function view(id: string) {
    return solar.bodies.get(id);
  }

  /** Drawn now: inside its window (comets) and not switched off by the Comets layer. */
  function shown(v: BodyView | undefined): v is BodyView {
    return !!v && v.visible && v.object.visible;
  }

  function followSelected(): void {
    if (selection.kind !== 'body') return;
    const v = view(selection.id);
    if (!shown(v)) return;
    if (camera.position.distanceTo(v.object.position) < v.radius * NEAR_RADII) rig.follow(v);
    else rig.flyTo(v);
    set(follow(selection));
  }

  // ---- Card --------------------------------------------------------------------------
  function model(): { model: CardModel; follow: CardFollow } | null {
    const state = deps.state();
    switch (selection.kind) {
      case 'none':
        return null;
      case 'body': {
        const info = bodyById(selection.id);
        const v = view(selection.id);
        if (!info) return null;
        const mode: CardFollow = !shown(v) ? null : selection.following ? 'release' : 'follow';
        return { model: bodyCard(info, state), follow: mode };
      }
      case 'star': {
        const star = starsByHr.get(selection.hr);
        if (!star) return null;
        return { model: starCard({ hr: star.hr, name: star.name, mag: star.mag, dir: fromThree(star.dir) }, state), follow: null };
      }
      case 'constellation': {
        const c = sky.constellations[constellationIndex];
        return c ? { model: constellationCard(c, state), follow: null } : null;
      }
    }
  }

  function refresh(now: number): void {
    if (now - lastRefresh < CARD_REFRESH_MS) return;
    lastRefresh = now;
    const m = model();
    if (m) card.show(m.model, m.follow);
    else card.hide();
  }

  // ---- Sky picking -------------------------------------------------------------------
  const pickable: { index: number; dir: THREE.Vector3 }[] = [];
  void sky.ready.then(() => {
    sky.stars.forEach((s, index) => {
      starsByHr.set(s.hr, s);
      if (s.mag < PICKABLE_MAG) pickable.push({ index, dir: s.dir });
    });
  });

  const v = new THREE.Vector3();
  function project(dir: THREE.Vector3, size: { width: number; height: number }): { x: number; y: number } | null {
    v.copy(dir).multiplyScalar(SKY_RADIUS).add(camera.position).applyMatrix4(camera.matrixWorldInverse);
    if (v.z >= 0) return null;   // behind the camera
    v.applyMatrix4(camera.projectionMatrix);
    if (Math.abs(v.x) > 1.2 || Math.abs(v.y) > 1.2) return null;
    return { x: ((v.x + 1) / 2) * size.width, y: ((1 - v.y) / 2) * size.height };
  }

  function pickSkyAt(x: number, y: number): void {
    camera.updateMatrixWorld();
    const size = { width: canvas.clientWidth, height: canvas.clientHeight };
    const stars: ScreenStar[] = [];
    if (sky.starLayer.visible) {
      for (const p of pickable) {
        const s = project(p.dir, size);
        if (s) stars.push({ index: p.index, ...s });
      }
    }
    const segments: ScreenSegment[] = [];
    if (sky.lineLayer.visible) {
      sky.constellations.forEach((c, index) => {
        for (let k = 0; k < c.segments.length; k += 2) {
          const a = project(c.segments[k], size);
          const b = a && project(c.segments[k + 1], size);
          if (a && b) segments.push({ index, ax: a.x, ay: a.y, bx: b.x, by: b.y });
        }
      });
    }
    const hit = pickSky(stars, segments, x, y);
    if (hit?.kind === 'star') selector.selectStar(hit.index);
    else if (hit?.kind === 'constellation') selector.selectConstellation(hit.index);
  }

  rig.onSelect((id, at) => {
    if (id) selector.selectBody(id);
    else pickSkyAt(at.x, at.y);
  });

  // Escape and H close the card and fly home, from anywhere (a focused checkbox included);
  // popovers (20) and the catalogue (10) claim Escape first.
  keys.bind(['Escape', 'h'], () => {
    selector.home();
    return true;
  });

  const selector: Selector = {
    get selection() {
      return selection;
    },
    card,
    selectBody(id) {
      const v = view(id);
      if (!v) return;
      let next = select(selection, { kind: 'body', id });
      if (shown(v)) {
        rig.flyTo(v);
        next = follow(next);
      } else {
        rig.release();   // a hidden comet: show its card, let go of whatever was followed
      }
      set(next);
    },
    selectStar(index) {
      const star = sky.stars[index];
      if (!star) return;
      rig.face(star.dir);
      set(select(selection, { kind: 'star', hr: star.hr }));
    },
    selectConstellation(index) {
      const c = sky.constellations[index];
      if (!c) return;
      constellationIndex = index;
      rig.face(c.dir);
      set(select(selection, { kind: 'constellation', id: c.id }));
    },
    close() {
      if (selection.kind === 'body' && selection.following) rig.release();
      set(clear());
    },
    home() {
      set(clear());
      rig.home();
    },
    onChange(handler) {
      handlers.add(handler);
      return () => handlers.delete(handler);
    },
    update() {
      if (selection.kind === 'body' && selection.following) {
        const v = view(selection.id);
        if (!shown(v)) {
          // A comet left its window, or the Comets layer was switched off: release, keep
          // the card (with the reason, if it left its window; spec §8).
          rig.release();
          set(onBodyHidden(selection, selection.id));
        } else if (rig.followed !== v) {
          set(release(selection));   // the rig let go by other means
        }
      }
      refresh(performance.now());
    },
  };
  return selector;
}
