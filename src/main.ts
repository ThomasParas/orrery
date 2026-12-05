import '@fontsource/old-standard-tt/400.css';
import '@fontsource/old-standard-tt/400-italic.css';
import '@fontsource/cinzel/500.css';
import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mixPalette, type Palette } from './render/palette';
import { createAsteroidBelt } from './render/asteroid-belt';
import { createEclipticRing } from './render/ecliptic-ring';
import { createOrbits } from './render/orbits';
import { createPaper } from './render/paper';
import { createSky } from './render/sky';
import { createSolarSystem } from './render/solar-system';
import { paletteFor, readTheme, toggleLabel, toggled, writeTheme, type Theme } from './render/theme';
import { applyPalette, createSharedUniforms, setViewport } from './render/uniforms';
import { parseDate, utFromCalendar } from './sim/calendar';
import { Clock } from './sim/clock';
import { computeSystem } from './sim/system';

const canvas = document.querySelector<HTMLCanvasElement>('#plate');
const toggle = document.querySelector<HTMLButtonElement>('#theme-toggle');
if (!canvas || !toggle) throw new Error('index.html is missing #plate or #theme-toggle');

if (!canvas.getContext('webgl2')) {
  const plate = document.createElement('p');
  plate.className = 'no-webgl';
  plate.textContent = 'This orrery needs a browser that can draw WebGL 2. Try a recent Chrome, Firefox, Safari or Edge.';
  document.body.replaceChildren(plate);
  throw new Error('WebGL 2 unavailable');
}

const params = new URLSearchParams(location.search);
const pinnedTheme = params.get('theme');
let theme: Theme = pinnedTheme === 'parchment' || pinnedTheme === 'night' ? pinnedTheme : readTheme(localStorage);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

// ---- Scene -------------------------------------------------------------------------

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 4000);

const shared = createSharedUniforms(paletteFor(theme));
scene.add(createPaper(shared));

const solar = createSolarSystem(shared);
scene.add(solar.group);
const orbits = createOrbits(shared, solar);
scene.add(orbits.group);
const ring = createEclipticRing(shared);
scene.add(ring.group);
const belt = createAsteroidBelt(shared);
scene.add(belt.points);
const sky = createSky(shared);
scene.add(sky.group);

// ---- Clock ---------------------------------------------------------------------------

const clock = new Clock(Date.now());
const dateParam = params.get('date');
if (dateParam) {
  const parsed = parseDate(dateParam);
  if (parsed.ok) {
    clock.jumpTo(utFromCalendar(parsed.date));
    clock.setSpeedIndex(0);
  } else {
    console.warn(`Ignoring ?date=${dateParam}: ${parsed.error}`);
  }
}

// ---- Camera (interim: OrbitControls until the rig in Task 10) -----------------------

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.zoomSpeed = 1.2;
controls.enablePan = false;
controls.minDistance = 0.9 * 2.2;
controls.maxDistance = 200;
camera.position.set(0, 70, 150);
controls.target.set(0, 0, 0);

/** Interim follow: the target and camera move with the followed body, keeping their offset. */
let following: string | null = null;
const followDelta = new THREE.Vector3();

let state = computeSystem(clock.ut);
solar.update(state, camera);
const tBuild = performance.now();
orbits.update(state);
if (import.meta.env.DEV) console.info(`orbit paths built in ${(performance.now() - tBuild).toFixed(1)} ms`);

const focusParam = params.get('focus');
const focused = focusParam ? solar.bodies.get(focusParam) : undefined;
if (focused) {
  following = focused.info.id;
  controls.minDistance = focused.radius * 2.2;
  const p = focused.object.position;
  controls.target.copy(p);
  camera.position.copy(p).add(new THREE.Vector3(0, 0.35, 1).normalize().multiplyScalar(focused.radius * 6));
} else if (focusParam) {
  console.warn(`Ignoring ?focus=${focusParam}: no such body`);
}
controls.update();

/** Wider field of view up close makes near views feel monumental (spec §7). */
function updateFov(distance: number): void {
  const t = THREE.MathUtils.smoothstep(Math.log(distance), Math.log(controls.minDistance), Math.log(40));
  const fov = THREE.MathUtils.lerp(55, 35, t);
  if (Math.abs(camera.fov - fov) > 0.01) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
}

/** Near plane follows the zoom so close views never clip; only re-project on a real change. */
function updateClipPlanes(distance: number): void {
  const near = THREE.MathUtils.clamp(distance * 0.01, 0.002, 1);
  if (Math.abs(near - camera.near) > camera.near * 0.1) {
    camera.near = near;
    camera.far = 4000;
    camera.updateProjectionMatrix();
  }
}

function resize(): void {
  const width = window.innerWidth;
  const height = window.innerHeight;
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  setViewport(shared, renderer);
  orbits.setResolution(width, height);
  ring.setResolution(width, height);
  sky.setResolution(width, height);
}
window.addEventListener('resize', resize);
resize();

// ---- Theme ---------------------------------------------------------------------------

function setPageColours(p: Palette): void {
  const css = (c: readonly number[]) => `rgb(${c.map((v) => Math.round(v * 255)).join(' ')})`;
  document.documentElement.style.setProperty('--plate-paper', css(p.paper));
  document.documentElement.style.setProperty('--plate-ink', css(p.ink));
}

let fade: { from: Palette; to: Palette; start: number } | null = null;
const FADE_MS = 600;

function showTheme(next: Theme, animate: boolean): void {
  const target = paletteFor(next);
  if (animate && !reducedMotion.matches) {
    fade = { from: paletteFor(theme), to: target, start: performance.now() };
  } else {
    fade = null;
    applyPalette(shared, target);
    setPageColours(target);
  }
  theme = next;
  toggle!.textContent = toggleLabel(theme);
}

function switchTheme(): void {
  const next = toggled(theme);
  showTheme(next, true);
  if (!pinnedTheme) writeTheme(localStorage, next);
}

toggle.addEventListener('click', switchTheme);
window.addEventListener('keydown', (event) => {
  if (event.key === 't' || event.key === 'T') {
    event.preventDefault();
    switchTheme();
  }
});
showTheme(theme, false);

if (params.has('tune')) {
  const { openTuningPanel } = await import('./tune');
  const tunable = ['jupiter', 'saturn', 'earth', 'moon'].flatMap((id) => {
    const body = solar.bodies.get(id)?.engraved;
    return body ? [[id, body] as const] : [];
  });
  openTuningPanel(shared, Object.fromEntries(tunable));
}

if (import.meta.env.DEV) {
  (window as unknown as { __orrery: unknown }).__orrery = { clock, solar, orbits, ring, sky, belt, camera, controls, computeSystem };
}

// ---- Frame loop ----------------------------------------------------------------------

const timer = new THREE.Timer();
let simMs = 0;
let simFrames = 0;
renderer.setAnimationLoop((now) => {
  timer.update(now);
  const dtSeconds = timer.getDelta();
  if (fade) {
    const t = Math.min(1, (performance.now() - fade.start) / FADE_MS);
    const p = mixPalette(fade.from, fade.to, t);
    applyPalette(shared, p);
    setPageColours(p);
    if (t === 1) fade = null;
  }

  // Simulation → scene (spec §4 per-frame data flow).
  const t0 = performance.now();
  clock.tick(dtSeconds, Date.now());
  state = computeSystem(clock.ut);
  solar.update(state, camera);
  orbits.update(state);
  belt.update(state.tt);
  if (import.meta.env.DEV && simFrames < 120) {
    simMs += performance.now() - t0;
    if (++simFrames === 120) console.info(`computeSystem + update: ${(simMs / 120).toFixed(2)} ms per frame (120-frame mean)`);
  }

  if (following) {
    const view = solar.bodies.get(following);
    if (view && view.visible) {
      followDelta.subVectors(view.object.position, controls.target);
      controls.target.add(followDelta);
      camera.position.add(followDelta);
    }
  }
  controls.update();
  const distance = camera.position.distanceTo(controls.target);
  updateFov(distance);
  updateClipPlanes(distance);
  sky.update(camera);
  solar.sun.face(camera);
  renderer.render(scene, camera);
});
