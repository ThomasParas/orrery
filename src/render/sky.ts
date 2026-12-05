import * as THREE from 'three';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { vec } from '../sim/vec';
import { toThreeInto } from './frame';
import { createInkLineMaterial, plainInk } from './ink-line';
import type { SharedUniforms } from './uniforms';

/** The sky sits on a sphere this far from the camera, inside `far = 4000`. */
export const SKY_RADIUS = 1000;

/** One star of the catalogue, in three space, for picking and the info card (Plan 4). */
export interface SkyStar {
  /** Bright Star Catalogue number. */
  hr: number;
  /** IAU proper name, if it has one. */
  name: string | null;
  mag: number;
  /** Unit direction in three space (from the camera: the dome is camera-centred). */
  dir: THREE.Vector3;
}

export interface SkyConstellation {
  /** IAU abbreviation (both halves of Serpens are "Ser"). */
  id: string;
  name: string;
  /** Unit direction of the mean of its line vertices, in three space: where to turn to face it. */
  dir: THREE.Vector3;
  /** Its figure's segments as pairs of unit directions [a0, b0, a1, b1, …], for picking. */
  segments: THREE.Vector3[];
}

export interface Sky {
  group: THREE.Group;
  /** Star symbols. Toggle with `.visible`. */
  starLayer: THREE.Points;
  /** Dashed constellation figures. Toggle with `.visible` (the Plan 4 layer). */
  lineLayer: LineSegments2;
  /** Filled once the catalogue has loaded (brightest first). */
  stars: SkyStar[];
  constellations: SkyConstellation[];
  /** Resolves when both catalogues have loaded (or failed: the sky stays empty). */
  /** Resolves true once the stars and figures are loaded, false if they could not be. */
  ready: Promise<boolean>;
  /** Keep the dome centred on the camera, so it never parallaxes or clips. */
  update(camera: THREE.Camera): void;
  setResolution(cssWidth: number, cssHeight: number): void;
}

interface StarsFile {
  v: number;
  stars: [number, number, number, number, number][];
  names: Record<string, string>;
}
interface ConstellationsFile {
  v: number;
  constellations: { id: string; name: string; lines: [number, number, number][][] }[];
}

const BASE = `${import.meta.env.BASE_URL}data/`;

async function fetchJson<T>(name: string): Promise<T> {
  const response = await fetch(`${BASE}${name}`);
  if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`);
  return (await response.json()) as T;
}

function starMaterial(shared: SharedUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared },
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      uniform float uPixelRatio;
      attribute float aMag;
      varying float vMag;
      varying float vSize;
      void main() {
        vMag = aMag;
        // Chart symbol size from magnitude, in CSS px.
        float size = clamp(7.5 - 1.1 * aMag, 1.2, 9.0);
        vSize = size * uPixelRatio;
        gl_PointSize = vSize;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uInk;
      uniform float uPixelRatio;
      varying float vMag;
      varying float vSize;
      void main() {
        // Device pixels from the sprite centre.
        vec2 p = (gl_PointCoord - 0.5) * vSize;
        float hs = 0.5 * vSize;
        float aa = 0.75;
        bool rays = vMag < 1.5;
        float discR = rays ? 0.35 * vSize : max(hs - aa, 0.5);
        float cover = 1.0 - smoothstep(discR - aa, discR + aa, length(p));
        if (rays) {
          float w = 0.55 * uPixelRatio;   // ray half-width
          float fade = 1.0 - smoothstep(hs - 2.0 * aa, hs, length(p));
          float rayCover = max(
            1.0 - smoothstep(w - aa, w + aa, abs(p.x)),
            1.0 - smoothstep(w - aa, w + aa, abs(p.y)));
          if (vMag < 0.5) {
            vec2 q = vec2(p.x + p.y, p.x - p.y) * 0.70710678;
            float shorter = 1.0 - smoothstep(0.7 * hs - aa, 0.7 * hs, length(p));
            rayCover = max(rayCover, shorter * max(
              1.0 - smoothstep(w - aa, w + aa, abs(q.x)),
              1.0 - smoothstep(w - aa, w + aa, abs(q.y))));
          }
          cover = max(cover, rayCover * fade);
        }
        // Sub-pixel symbols: scale coverage by area so faint stars stay faint, not blocky.
        cover *= min(1.0, vSize * vSize / 4.0);
        float alpha = cover * mix(1.0, 0.45, smoothstep(2.0, 6.5, vMag));
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(uInk, alpha);
      }
    `,
  });
}

/** A camera-centred star chart: BSC5 star symbols and dashed constellation figures. */
export function createSky(shared: SharedUniforms): Sky {
  const group = new THREE.Group();
  group.name = 'sky';
  // After the paper, before everything else; depth-tested so bodies hide the stars behind them.
  const starGeometry = new THREE.BufferGeometry();
  const starLayer = new THREE.Points(starGeometry, starMaterial(shared));
  starLayer.name = 'stars';
  starLayer.renderOrder = -0.5;
  starLayer.frustumCulled = false;

  const lineMaterial = createInkLineMaterial(shared, { linewidth: 0.8, opacity: 0.35 });
  lineMaterial.dashed = true;
  // World units on the dome: 1 unit ≈ 1.27 CSS px at 35° FOV and 800 px tall.
  lineMaterial.dashSize = 4.5;
  lineMaterial.gapSize = 3.2;
  const lineGeometry = new LineSegmentsGeometry();
  const lineLayer = new LineSegments2(lineGeometry, lineMaterial);
  lineLayer.name = 'constellation-lines';
  lineLayer.renderOrder = -0.5;
  lineLayer.frustumCulled = false;
  lineLayer.visible = false;   // nothing to draw until the catalogue arrives
  group.add(starLayer, lineLayer);

  const stars: SkyStar[] = [];
  const constellations: SkyConstellation[] = [];
  const v = new THREE.Vector3();

  const loadStars = fetchJson<StarsFile>('stars.json').then((file) => {
    const positions = new Float32Array(file.stars.length * 3);
    const mags = new Float32Array(file.stars.length);
    file.stars.forEach(([x, y, z, mag, hr], i) => {
      toThreeInto(vec(x, y, z), v).normalize();
      positions.set([v.x * SKY_RADIUS, v.y * SKY_RADIUS, v.z * SKY_RADIUS], i * 3);
      mags[i] = mag;
      stars.push({ hr, name: file.names[hr] ?? null, mag, dir: v.clone() });
    });
    starGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    starGeometry.setAttribute('aMag', new THREE.BufferAttribute(mags, 1));
  });

  const loadLines = fetchJson<ConstellationsFile>('constellations.json').then((file) => {
    const positions: number[] = [];
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    for (const c of file.constellations) {
      const mean = new THREE.Vector3();
      const segments: THREE.Vector3[] = [];
      for (const line of c.lines) {
        for (let k = 0; k < line.length; k++) {
          toThreeInto(vec(...line[k]), b).normalize();
          mean.add(b);
          if (k > 0) {
            toThreeInto(vec(...line[k - 1]), a).normalize();
            positions.push(a.x * SKY_RADIUS, a.y * SKY_RADIUS, a.z * SKY_RADIUS, b.x * SKY_RADIUS, b.y * SKY_RADIUS, b.z * SKY_RADIUS);
            segments.push(a.clone(), b.clone());
          }
        }
      }
      constellations.push({ id: c.id, name: c.name, dir: mean.normalize(), segments });
    }
    lineGeometry.setPositions(positions);
    lineGeometry.setColors(plainInk(positions.length / 3));
    lineLayer.computeLineDistances();
    lineLayer.visible = true;
  });

  const ready = Promise.all([loadStars, loadLines]).then(
    () => true,
    (error: unknown) => {
      console.warn('The star chart could not be loaded; the sky stays empty.', error);
      return false;
    },
  );

  return {
    group,
    starLayer,
    lineLayer,
    stars,
    constellations,
    ready,
    update(camera) {
      group.position.copy(camera.position);
    },
    setResolution(width, height) {
      lineMaterial.resolution.set(width, height);
    },
  };
}
