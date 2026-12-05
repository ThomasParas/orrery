import '@fontsource/old-standard-tt/400.css';
import '@fontsource/old-standard-tt/400-italic.css';
import '@fontsource/cinzel/500.css';
import './style.css';
import * as THREE from 'three';
import { mixPalette, type Palette } from './render/palette';
import { createRig } from './camera/rig';
import { createAsteroidBelt } from './render/asteroid-belt';
import { createEclipticRing } from './render/ecliptic-ring';
import { createFinish } from './render/finish';
import { createOrbits } from './render/orbits';
import { createPaper } from './render/paper';
import { createSky } from './render/sky';
import { createSolarSystem } from './render/solar-system';
import { paletteFor, readTheme, toggleLabel, toggled, writeTheme, type Theme } from './render/theme';
import { applyPalette, createSharedUniforms, setViewport } from './render/uniforms';
import { parseDate, utFromCalendar } from './sim/calendar';
import { Clock } from './sim/clock';
import { computeSystem } from './sim/system';
import { mountCatalogue } from './ui/catalogue';
import { createKeys } from './ui/keys';
import { createLayerControl } from './ui/layer-control';
import { mountLabels } from './ui/labels';
import { mountMenu } from './ui/menu';
import { mountRegulator } from './ui/regulator';
import { mountSelection } from './ui/selector';
import { CARTOUCHE, PLATES } from './ui/copy';
import { maybeShowPhoneNote, showErrorPlate, showNote } from './ui/plates';

const canvas = document.querySelector<HTMLCanvasElement>('#plate');
const toggle = document.querySelector<HTMLButtonElement>('#theme-toggle');
if (!canvas || !toggle) throw new Error('index.html is missing #plate or #theme-toggle');

if (!canvas.getContext('webgl2')) {
  document.body.replaceChildren();
  showErrorPlate(document.body, PLATES.noWebgl);
  // Stop here without an uncaught error: the plate is the whole message.
  await new Promise<never>(() => {});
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
const finish = createFinish(shared);
scene.add(finish.mesh);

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

// ---- Camera ----------------------------------------------------------------------------

const rig = createRig(camera, canvas, solar.bodies, reducedMotion);

let state = computeSystem(clock.ut);
solar.update(state, camera);
const tBuild = performance.now();
orbits.update(state);
if (import.meta.env.DEV) console.info(`orbit paths built in ${(performance.now() - tBuild).toFixed(1)} ms`);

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
  rig.resize(width, height);
}
window.addEventListener('resize', resize);
resize();
if (import.meta.env.DEV) console.info(`home distance ${rig.homeDistance}, max distance ${rig.maxDistance} (aspect ${camera.aspect.toFixed(3)})`);

const focusParam = params.get('focus');
const focused = focusParam ? solar.bodies.get(focusParam) : undefined;
if (focused) {
  // `dist=` (diagram units) sets the starting distance, for screenshots that need a wider frame.
  const dist = Number(params.get('dist'));
  rig.flyTo(focused, { cut: true, distance: dist > focused.radius * 2.2 ? dist : undefined });
}
else if (focusParam) console.warn(`Ignoring ?focus=${focusParam}: no such body`);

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
showTheme(theme, false);

// ---- Interface (plate furniture) ---------------------------------------------------------

// The title cartouche (its About link is added by the menu).
const cartouche = document.querySelector<HTMLElement>('.cartouche');
if (cartouche) {
  const title = document.createElement('p');
  title.className = 'cartouche__title';
  title.textContent = CARTOUCHE.title;
  const sub = document.createElement('p');
  sub.className = 'cartouche__sub';
  sub.textContent = CARTOUCHE.sub;
  const home = document.createElement('a');
  home.className = 'plate-link cartouche__home';
  home.href = CARTOUCHE.homeHref;
  home.textContent = CARTOUCHE.home;
  cartouche.replaceChildren(title, sub, home);
}

const keys = createKeys();
keys.bind(['t'], switchTheme);
const regulator = mountRegulator(document.body, clock, keys);
const selector = mountSelection(document.body, { rig, solar, sky, camera, canvas, keys, state: () => state });
const layers = createLayerControl({ solar, orbits, belt, sky }, localStorage);
const labels = mountLabels({
  solar, camera, canvas, rig, layers,
  selectedId: () => (selector.selection.kind === 'body' ? selector.selection.id : null),
});
const catalogue = mountCatalogue(document.body, { keys, select: (id) => selector.selectBody(id) });
const menu = mountMenu(document.body, {
  keys,
  layers,
  themeToggle: toggle,
  catalogue,
  home: () => selector.home(),
  cartouche,
});
// On a narrow screen the card is a bottom sheet: shift the picture up by half its height so
// the followed body sits in the middle of the part still visible.
const narrow = matchMedia('(max-width: 820px)');
function frameAroundCard(): void {
  const sheet = narrow.matches && selector.card.open ? selector.card.element.offsetHeight : 0;
  if (sheet > 0) camera.setViewOffset(window.innerWidth, window.innerHeight, 0, sheet / 2, window.innerWidth, window.innerHeight);
  else if (camera.view?.enabled) camera.clearViewOffset();
  camera.updateProjectionMatrix();
}
selector.onChange(() => queueMicrotask(frameAroundCard));   // after the card has re-rendered
narrow.addEventListener('change', frameAroundCard);
window.addEventListener('resize', frameAroundCard);

// Tab order follows the plate: cartouche, menu (and its popovers), catalogue, card, regulator.
document.body.append(catalogue.element, selector.card.element, regulator.element);

// ---- Notes and error plates (spec §8) -------------------------------------------------------

void sky.ready.then((ok) => {
  if (!ok) showNote(document.body, PLATES.starsFailed);
});
maybeShowPhoneNote(document.body, sessionStorage);

// A lost context: say so, and rebuild everything by reloading once the browser restores it.
let lostPlate: { remove(): void } | null = null;
canvas.addEventListener('webglcontextlost', (event) => {
  event.preventDefault();
  lostPlate ??= showErrorPlate(document.body, PLATES.contextLost);
});
canvas.addEventListener('webglcontextrestored', () => location.reload());

if (params.has('tune')) {
  const { openTuningPanel } = await import('./tune');
  const tunable = ['jupiter', 'saturn', 'earth', 'moon'].flatMap((id) => {
    const body = solar.bodies.get(id)?.engraved;
    return body ? [[id, body] as const] : [];
  });
  openTuningPanel(shared, Object.fromEntries(tunable));
}

if (import.meta.env.DEV) {
  (window as unknown as { __orrery: unknown }).__orrery = { clock, regulator, selector, layers, labels, catalogue, menu, solar, orbits, ring, sky, belt, rig, finish, renderer, camera, controls: rig.controls, computeSystem };
}

// ---- Frame loop ----------------------------------------------------------------------

const timer = new THREE.Timer();
let simMs = 0;
let simFrames = 0;
function frame(now: number): void {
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
  layers.applyFrame();
  if (import.meta.env.DEV && simFrames < 120) {
    simMs += performance.now() - t0;
    if (++simFrames === 120) console.info(`computeSystem + update: ${(simMs / 120).toFixed(2)} ms per frame (120-frame mean)`);
  }

  rig.update(dtSeconds);
  labels.update();
  regulator.update();
  selector.update();
  catalogue.update(state);
  sky.update(camera);
  solar.sun.face(camera);
  renderer.render(scene, camera);
}

// A hidden tab draws nothing; the clock is left alone (its next delta is capped anyway).
function runWhileVisible(): void {
  if (document.hidden) {
    renderer.setAnimationLoop(null);
  } else {
    timer.reset();
    renderer.setAnimationLoop(frame);
  }
}
document.addEventListener('visibilitychange', runWhileVisible);
runWhileVisible();
