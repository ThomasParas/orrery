import '@fontsource/old-standard-tt/400.css';
import '@fontsource/old-standard-tt/400-italic.css';
import '@fontsource/cinzel/500.css';
import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createEngravedBody } from './render/engraved-body';
import { createEngravedSun } from './render/engraved-sun';
import { mixPalette, type Palette } from './render/palette';
import { createPaper } from './render/paper';
import { loadBodyTexture } from './render/textures';
import { paletteFor, readTheme, toggleLabel, toggled, writeTheme, type Theme } from './render/theme';
import { applyPalette, createSharedUniforms, setViewport } from './render/uniforms';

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

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, 1, 0.01, 1000);

const shared = createSharedUniforms(paletteFor(theme));
scene.add(createPaper(shared));

const sun = createEngravedSun(shared, 3.2);
scene.add(sun.mesh);

const jupiter = createEngravedBody(shared, { radius: 1.2, tint: '#c9935a', bands: 0.35 });
jupiter.group.position.set(8, 0, 0);
jupiter.setAxis(new THREE.Vector3(0, 1, 0).applyAxisAngle(new THREE.Vector3(0, 0, 1), THREE.MathUtils.degToRad(3)));
jupiter.setSunPosition(new THREE.Vector3(0, 0, 0));
void loadBodyTexture('jupiter').then(jupiter.setMap);
scene.add(jupiter.group);

const moon = createEngravedBody(shared, { radius: 0.2, tint: '#a39e93', bands: 0 });
moon.group.position.set(8.6, 0.25, 2.4);
void loadBodyTexture('moon').then(moon.setMap);
scene.add(moon.group);

const controls = new OrbitControls(camera, canvas);
controls.target.copy(jupiter.group.position);
controls.enableDamping = true;
controls.zoomSpeed = 1.2;
controls.minDistance = 1.7;
controls.maxDistance = 60;
controls.enablePan = false;

const VIEWS = {
  far: new THREE.Vector3(8, 18, 40),
  mid: new THREE.Vector3(6.2, 1.6, 5.6),
  near: new THREE.Vector3(7.3, 0.4, 1.75),
} as const;
const view = params.get('view');
const start = view === 'far' || view === 'mid' || view === 'near' ? VIEWS[view] : VIEWS.mid;
camera.position.copy(start);
controls.update();

/** Wider field of view up close makes near views feel monumental (spec §7). */
function updateFov(): void {
  const d = camera.position.distanceTo(controls.target);
  const t = THREE.MathUtils.smoothstep(Math.log(d), Math.log(controls.minDistance), Math.log(12));
  const fov = THREE.MathUtils.lerp(55, 35, t);
  if (Math.abs(camera.fov - fov) > 0.01) {
    camera.fov = fov;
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
}
window.addEventListener('resize', resize);
resize();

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
  openTuningPanel(shared, { jupiter, moon });
}

const clock = new THREE.Timer();
renderer.setAnimationLoop((now) => {
  clock.update(now);
  const elapsed = clock.getElapsed();
  if (fade) {
    const t = Math.min(1, (performance.now() - fade.start) / FADE_MS);
    const p = mixPalette(fade.from, fade.to, t);
    applyPalette(shared, p);
    setPageColours(p);
    if (t === 1) fade = null;
  }
  jupiter.setSpin(elapsed * 0.25);
  moon.setSpin(elapsed * 0.05);
  controls.update();
  updateFov();
  sun.face(camera);
  renderer.render(scene, camera);
});
