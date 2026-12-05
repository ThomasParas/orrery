import * as THREE from 'three';
import { DISTANCE_K } from '../sim/scale';
import type { SharedUniforms } from './uniforms';

const GAUSS_K = 0.01720209895;
/** Kirkwood gaps (AU): 3:1, 5:2 and 7:3 resonances with Jupiter. */
const GAPS = [2.5, 2.82, 2.95];
const TWO_PI = Math.PI * 2;
/**
 * The shader adds `n × (tt − base)`; the mean anomaly at `base` is computed on the CPU in
 * double precision and re-based whenever `tt` drifts this far, keeping the float argument
 * small (n × 2048 d ≤ 12 rad, float error ~1e-6 rad).
 */
const REBASE_DAYS = 2048;

export interface AsteroidBelt {
  points: THREE.Points;
  /** Layer toggle for Plan 4. */
  visible: boolean;
  /** Advance the belt to TT days since J2000. */
  update(tt: number): void;
}

/** mulberry32: a small fixed-seed PRNG, so the belt looks the same on every visit. */
function mulberry32(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Rock {
  a: number;
  e: number;
  i: number;
  node: number;
  peri: number;
  m0: number;
}

export function generateRocks(count: number, seed = 1801): Rock[] {
  const rand = mulberry32(seed);
  const rocks: Rock[] = [];
  while (rocks.length < count) {
    const a = 2.1 + 1.2 * rand();
    if (GAPS.some((g) => Math.abs(a - g) <= 0.03) && rand() < 0.7) continue;
    let i: number;
    do {
      // Half-normal, σ 6°, by Box–Muller; redraw past 15°.
      const g = Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(TWO_PI * rand());
      i = Math.abs(g) * 6;
    } while (i > 15);
    rocks.push({ a, e: 0.2 * rand(), i: (i * Math.PI) / 180, node: TWO_PI * rand(), peri: TWO_PI * rand(), m0: TWO_PI * rand() });
  }
  return rocks;
}

/** About 3,000 stipple points between Mars and Jupiter, propagated by Kepler's equation on the GPU. */
export function createAsteroidBelt(shared: SharedUniforms, count = 3000): AsteroidBelt {
  const rocks = generateRocks(count);
  const geometry = new THREE.BufferGeometry();
  const shape = new Float32Array(count * 4);   // a, e, i, n
  const angles = new Float32Array(count * 2);  // node, peri
  const base = new Float32Array(count);        // mean anomaly at baseTt
  rocks.forEach((r, k) => {
    shape.set([r.a, r.e, r.i, GAUSS_K / Math.pow(r.a, 1.5)], k * 4);
    angles.set([r.node, r.peri], k * 2);
  });
  // `position` only gives three a bounding sphere; the shader computes the real one.
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  geometry.setAttribute('aShape', new THREE.BufferAttribute(shape, 4));
  geometry.setAttribute('aAngles', new THREE.BufferAttribute(angles, 2));
  const baseAttr = new THREE.BufferAttribute(base, 1);
  baseAttr.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('aMeanBase', baseAttr);
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), DISTANCE_K * Math.sqrt(3.3 * 1.2) + 1);

  const material = new THREE.ShaderMaterial({
    uniforms: { ...shared, uDt: { value: 0 }, uDistanceK: { value: DISTANCE_K } },
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      uniform float uDt;
      uniform float uDistanceK;
      uniform float uPixelRatio;
      attribute vec4 aShape;
      attribute vec2 aAngles;
      attribute float aMeanBase;
      void main() {
        float a = aShape.x, e = aShape.y, inc = aShape.z, n = aShape.w;
        float M = aMeanBase + n * uDt;
        float E = M;
        for (int k = 0; k < 5; k++) E -= (E - e * sin(E) - M) / (1.0 - e * cos(E));
        float xp = a * (cos(E) - e);
        float yp = a * sqrt(1.0 - e * e) * sin(E);
        float cO = cos(aAngles.x), sO = sin(aAngles.x);
        float cw = cos(aAngles.y), sw = sin(aAngles.y);
        float ci = cos(inc), si = sin(inc);
        vec3 p = vec3(
          (cO * cw - sO * sw * ci) * xp + (-cO * sw - sO * cw * ci) * yp,
          (sO * cw + cO * sw * ci) * xp + (-sO * sw + cO * cw * ci) * yp,
          sw * si * xp + cw * si * yp);
        float r = length(p);
        p *= uDistanceK * sqrt(r) / r;            // diagram distance, same direction
        vec3 world = vec3(p.x, p.z, -p.y);        // sim (x, y, z) → three (x, z, −y)
        gl_Position = projectionMatrix * modelViewMatrix * vec4(world, 1.0);
        gl_PointSize = 1.6 * uPixelRatio;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uInk;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float a = 0.55 * (1.0 - smoothstep(0.6, 1.0, d));
        if (a < 0.01) discard;
        gl_FragColor = vec4(uInk, a);
      }
    `,
  });
  const points = new THREE.Points(geometry, material);
  points.name = 'asteroid-belt';
  points.renderOrder = 2;

  let baseTt: number | null = null;
  return {
    points,
    get visible() {
      return points.visible;
    },
    set visible(v: boolean) {
      points.visible = v;
    },
    update(tt) {
      if (baseTt === null || Math.abs(tt - baseTt) > REBASE_DAYS) {
        baseTt = tt;
        for (let k = 0; k < count; k++) {
          const m = rocks[k].m0 + (GAUSS_K / Math.pow(rocks[k].a, 1.5)) * tt;   // double precision on the CPU
          base[k] = m - TWO_PI * Math.floor(m / TWO_PI);
        }
        baseAttr.needsUpdate = true;
      }
      material.uniforms.uDt.value = tt - baseTt;
    },
  };
}
