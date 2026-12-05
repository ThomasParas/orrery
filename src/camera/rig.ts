import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { BodyView } from '../render/solar-system';
import { ECLIPTIC_RING_RADIUS } from '../sim/scale';
import { pickNearest, type ScreenPoint } from './pick';

/** The default overview direction (elevation ≈ 25°), from the Sun. */
export const HOME_DIRECTION = new THREE.Vector3(0, 70, 150).normalize();
/** The ring's outer extent: the zodiac glyphs at R + 3.2, plus half a glyph. */
const RING_EXTENT = ECLIPTIC_RING_RADIUS + 3.2 + 1.2;
/** Fraction of the half-screen the ring may fill. */
const FIT_MARGIN = 0.95;
const WIDE_FOV = 35;
const CLOSE_FOV = 55;
const GLIDE_SECONDS = 1.1;
const FACE_SECONDS = 0.9;
/** Time constant of the follow's catch-up, in seconds. */
const FOLLOW_TAU = 0.12;
const ORBIT_STEP = THREE.MathUtils.degToRad(5);
const CLICK_SLOP_PX = 4;
const TAP_SLOP_PX = 10;
/** A moon closer than this to its planet's centre on screen is not pickable. */
const MOON_CLEARANCE_PX = 12;
const SUN_RADIUS = 0.9;

export type SelectHandler = (id: string | null, at: { x: number; y: number }) => void;

export interface Rig {
  readonly controls: OrbitControls;
  /** The body being followed (or glided to), or null in the overview. */
  readonly followed: BodyView | null;
  /** Current distance that frames the ring from the home direction, and the zoom-out limit. */
  readonly homeDistance: number;
  readonly maxDistance: number;
  /** Glide to a body (1.1 s, or a cut under reduced motion / `cut`), then follow it from `distance` (default radius × 6). */
  flyTo(view: BodyView, opts?: { cut?: boolean; distance?: number }): void;
  /** Follow a body from the current offset, catching up with damping (no glide). */
  follow(view: BodyView): void;
  /** Stop following; the camera stays where it is. */
  release(): void;
  /** Glide back to the whole-instrument view around the Sun and release the follow. */
  home(opts?: { cut?: boolean }): void;
  /** Turn about the target so a world direction (e.g. a star) lies behind it, in view. */
  face(direction: THREE.Vector3): void;
  /** The body nearest a canvas point (CSS px from the canvas's top left), or null. */
  pick(x: number, y: number): string | null;
  /** Called on every click (not drag) on the canvas, with the picked body or null. */
  onSelect(handler: SelectHandler): () => void;
  /** Call on resize, after the camera's aspect is set. */
  resize(width: number, height: number): void;
  update(dtSeconds: number): void;
}

const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** Smallest distance from `direction` at which the whole ring fits the frame (35° FOV). */
export function ringFitDistance(direction: THREE.Vector3, aspect: number): number {
  const cam = new THREE.PerspectiveCamera(WIDE_FOV, aspect, 0.1, 4000);
  const p = new THREE.Vector3();
  const fits = (d: number) => {
    cam.position.copy(direction).normalize().multiplyScalar(d);
    cam.up.set(0, 1, 0);
    cam.lookAt(0, 0, 0);
    cam.updateMatrixWorld();
    for (let k = 0; k < 360; k += 2) {
      const a = THREE.MathUtils.degToRad(k);
      p.set(RING_EXTENT * Math.cos(a), 0, RING_EXTENT * Math.sin(a)).project(cam);
      if (Math.abs(p.x) > FIT_MARGIN || Math.abs(p.y) > FIT_MARGIN || p.z > 1) return false;
    }
    return true;
  };
  let lo = RING_EXTENT, hi = 2000;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (fits(mid)) hi = mid;
    else lo = mid;
  }
  return Math.ceil(hi);
}

interface Glide {
  kind: 'glide';
  elapsed: number;
  duration: number;
  fromTarget: THREE.Vector3;
  fromDir: THREE.Vector3;
  fromDistance: number;
  toDir: THREE.Vector3;
  toDistance: number;
  /** The destination target, read each frame (a moving body), or fixed. */
  dest: () => THREE.Vector3;
  /** Follow this body when the glide ends. */
  then: BodyView | null;
}
interface Turn {
  kind: 'turn';
  elapsed: number;
  duration: number;
  from: THREE.Vector3;
  to: THREE.Vector3;
}

export function createRig(
  camera: THREE.PerspectiveCamera,
  canvas: HTMLCanvasElement,
  bodies: Map<string, BodyView>,
  reducedMotion: MediaQueryList,
): Rig {
  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.zoomSpeed = 1.2;
  controls.minDistance = SUN_RADIUS * 2.2;

  let followed: BodyView | null = null;
  const lastFollowed = new THREE.Vector3();
  let animation: Glide | Turn | null = null;
  /** Untouched since the last home: a resize re-frames the ring. */
  let atHome = true;
  let homeDistance = 187;
  let maxDistance = 270;
  let width = 1;
  let height = 1;
  const handlers = new Set<SelectHandler>();

  const v = new THREE.Vector3();
  const offset = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const partial = new THREE.Quaternion();
  const spherical = new THREE.Spherical();
  const ORIGIN = new THREE.Vector3();

  controls.addEventListener('start', () => {
    atHome = false;
  });

  function setAnimating(on: boolean): void {
    controls.enabled = !on;
    // Damping off discards any leftover drag momentum, so it cannot fight the animation.
    controls.enableDamping = !on;
  }

  function startFollow(view: BodyView): void {
    followed = view;
    lastFollowed.copy(view.object.position);
    controls.minDistance = view.radius * 2.2;
  }

  function glide(dest: () => THREE.Vector3, toDir: THREE.Vector3, toDistance: number, then: BodyView | null, cut: boolean): void {
    offset.subVectors(camera.position, controls.target);
    if (offset.lengthSq() < 1e-12) offset.copy(toDir).setLength(toDistance);   // first placement
    animation = {
      kind: 'glide',
      elapsed: 0,
      duration: cut || reducedMotion.matches ? 0 : GLIDE_SECONDS,
      fromTarget: controls.target.clone(),
      fromDir: offset.clone().normalize(),
      fromDistance: offset.length(),
      toDir: toDir.clone().normalize(),
      toDistance,
      dest,
      then,
    };
    followed = null;
    // Let the glide pass close to small bodies; the final limit is set when it ends.
    controls.minDistance = Math.min(controls.minDistance, toDistance / 2.8);
    setAnimating(true);
    step(0);
  }

  function step(dt: number): void {
    if (!animation) return;
    animation.elapsed += dt;
    const u = animation.duration === 0 ? 1 : Math.min(1, animation.elapsed / animation.duration);
    if (animation.kind === 'glide') {
      const g = animation;
      const zoomingIn = g.toDistance < g.fromDistance;
      // Zooming in, the target leads; zooming out, the distance leads.
      const ts = zoomingIn ? easeInOutCubic(Math.min(1, u / 0.75)) : easeInOutCubic(Math.max(0, (u - 0.25) / 0.75));
      const s = easeInOutCubic(u);
      const dest = g.dest();
      controls.target.lerpVectors(g.fromTarget, dest, ts);
      quat.setFromUnitVectors(g.fromDir, g.toDir);
      v.copy(g.fromDir).applyQuaternion(partial.identity().slerp(quat, s));
      const distance = Math.exp(THREE.MathUtils.lerp(Math.log(g.fromDistance), Math.log(g.toDistance), s));
      camera.position.copy(controls.target).addScaledVector(v, distance);
      if (u === 1) {
        animation = null;
        setAnimating(false);
        if (g.then) startFollow(g.then);
        else controls.minDistance = SUN_RADIUS * 2.2;
      }
    } else {
      const t = animation;
      const distance = camera.position.distanceTo(controls.target);
      quat.setFromUnitVectors(t.from, t.to);
      v.copy(t.from).applyQuaternion(partial.identity().slerp(quat, easeInOutCubic(u)));
      camera.position.copy(controls.target).addScaledVector(v, distance);
      if (u === 1) {
        animation = null;
        setAnimating(false);
      }
    }
  }

  function track(dt: number): void {
    if (!followed) return;
    if (!followed.visible) {
      followed = null;   // a comet left its window: stay where we are
      return;
    }
    const p = followed.object.position;
    // Move exactly with the body (no lag, however fast time runs) ...
    v.subVectors(p, lastFollowed);
    controls.target.add(v);
    camera.position.add(v);
    lastFollowed.copy(p);
    // ... and close any remaining gap with time-step-independent damping.
    const k = 1 - Math.exp(-dt / FOLLOW_TAU);
    v.subVectors(p, controls.target).multiplyScalar(k);
    controls.target.add(v);
    camera.position.add(v);
  }

  function updateLens(): void {
    const distance = camera.position.distanceTo(controls.target);
    const t = THREE.MathUtils.smoothstep(Math.log(distance), Math.log(controls.minDistance), Math.log(40));
    const fov = THREE.MathUtils.lerp(CLOSE_FOV, WIDE_FOV, t);
    const near = THREE.MathUtils.clamp(distance * 0.01, 0.002, 1);
    let changed = false;
    if (Math.abs(camera.fov - fov) > 0.01) {
      camera.fov = fov;
      changed = true;
    }
    if (Math.abs(near - camera.near) > camera.near * 0.1) {
      camera.near = near;
      changed = true;
    }
    if (camera.far !== 4000) {
      camera.far = 4000;
      changed = true;
    }
    if (changed) camera.updateProjectionMatrix();
  }

  function screenPoints(): ScreenPoint[] {
    camera.updateMatrixWorld();
    const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const out: ScreenPoint[] = [];
    for (const view of bodies.values()) {
      if (!view.visible || !view.object.visible) continue;
      v.copy(view.object.position).applyMatrix4(camera.matrixWorldInverse);
      const depth = -v.z;
      if (depth <= 0) continue;
      v.applyMatrix4(camera.projectionMatrix);
      out.push({
        id: view.info.id,
        x: ((v.x + 1) / 2) * width,
        y: ((1 - v.y) / 2) * height,
        depth,
        radiusPx: (view.radius / (depth * tanHalf)) * (height / 2),
      });
    }
    // A moon drawn on top of its planet (the wide view) would steal every click aimed at
    // the planet: it becomes pickable once it stands clear of the parent's centre.
    const byId = new Map(out.map((p) => [p.id, p]));
    return out.filter((p) => {
      const parentId = bodies.get(p.id)?.info.parent;
      const parent = parentId && parentId !== 'sun' ? byId.get(parentId) : undefined;
      return !parent || Math.hypot(p.x - parent.x, p.y - parent.y) >= MOON_CLEARANCE_PX;
    });
  }

  const rig: Rig = {
    controls,
    get followed() {
      return followed ?? (animation?.kind === 'glide' ? animation.then : null);
    },
    get homeDistance() {
      return homeDistance;
    },
    get maxDistance() {
      return maxDistance;
    },
    flyTo(view, opts = {}) {
      offset.subVectors(camera.position, controls.target);
      atHome = false;
      glide(() => view.object.position, offset.clone(), opts.distance ?? view.radius * 6 * Math.max(1, 1 / camera.aspect), view, opts.cut ?? false);
    },
    follow(view) {
      animation = null;
      setAnimating(false);
      atHome = false;
      startFollow(view);   // the gap to the body closes with the follow's damping
    },
    release() {
      if (animation?.kind === 'glide') {
        animation = null;
        setAnimating(false);
      }
      followed = null;
    },
    home(opts = {}) {
      glide(() => ORIGIN, HOME_DIRECTION, homeDistance, null, opts.cut ?? false);
      atHome = true;
    },
    face(direction) {
      if (animation?.kind === 'glide') return;
      const from = v.subVectors(camera.position, controls.target).normalize().clone();
      const to = direction.clone().normalize().negate();
      animation = { kind: 'turn', elapsed: 0, duration: reducedMotion.matches ? 0 : FACE_SECONDS, from, to };
      atHome = false;
      setAnimating(true);
      step(0);
    },
    pick(x, y) {
      return pickNearest(screenPoints(), x, y);
    },
    onSelect(handler) {
      handlers.add(handler);
      return () => handlers.delete(handler);
    },
    resize(w, h) {
      width = w;
      height = h;
      homeDistance = ringFitDistance(HOME_DIRECTION, camera.aspect);
      maxDistance = Math.max(homeDistance, ringFitDistance(new THREE.Vector3(0, 1, 1e-4), camera.aspect));
      controls.maxDistance = maxDistance;
      if (atHome && !animation) rig.home({ cut: true });
    },
    update(dt) {
      if (animation) step(dt);
      else track(dt);
      controls.update();
      updateLens();
    },
  };

  // ---- Clicks (not drags) pick a body -------------------------------------------------
  let down: { x: number; y: number; id: number } | null = null;
  canvas.addEventListener('pointerdown', (e) => {
    down = { x: e.clientX, y: e.clientY, id: e.pointerId };
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!down || down.id !== e.pointerId) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    down = null;
    // A fingertip wobbles more than a mouse: allow a larger slop for a tap.
    if (moved >= (e.pointerType === 'touch' ? TAP_SLOP_PX : CLICK_SLOP_PX)) return;
    const rect = canvas.getBoundingClientRect();
    const at = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    const id = rig.pick(at.x, at.y);
    for (const h of handlers) h(id, at);
  });

  // ---- Keys: arrows orbit, H and Escape go home -----------------------------------------
  window.addEventListener('keydown', (e) => {
    // The interface's key handler (on document) runs first and prevents what it handles.
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    const el = e.target as HTMLElement | null;
    if (el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))) return;
    if (e.key === 'h' || e.key === 'H' || e.key === 'Escape') {
      e.preventDefault();
      rig.home();
      return;
    }
    const turn: Record<string, [number, number]> = {
      ArrowLeft: [-ORBIT_STEP, 0],
      ArrowRight: [ORBIT_STEP, 0],
      ArrowUp: [0, -ORBIT_STEP],
      ArrowDown: [0, ORBIT_STEP],
    };
    const d = turn[e.key];
    if (!d) return;
    e.preventDefault();
    if (animation) return;
    atHome = false;
    offset.subVectors(camera.position, controls.target);
    spherical.setFromVector3(offset);
    spherical.theta += d[0];
    spherical.phi = THREE.MathUtils.clamp(spherical.phi + d[1], 0.01, Math.PI - 0.01);
    offset.setFromSpherical(spherical);
    camera.position.copy(controls.target).add(offset);
  });

  return rig;
}
