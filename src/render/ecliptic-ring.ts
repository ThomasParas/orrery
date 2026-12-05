import * as THREE from 'three';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import type { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { ECLIPTIC_RING_RADIUS } from '../sim/scale';
import { vec } from '../sim/vec';
import { toThree } from './frame';
import { createInkLineMaterial, plainInk } from './ink-line';
import type { SharedUniforms } from './uniforms';

export const RING_BAND = 1.6;
const GLYPH_RADIUS = ECLIPTIC_RING_RADIUS + 3.2;
const NUMERAL_RADIUS = ECLIPTIC_RING_RADIUS + 2.4;
/** World height of a sign glyph: about 18 CSS px from the default wide view. */
const GLYPH_SIZE = 2.4;
const NUMERAL_SIZE = 1.1;
/** Aries … Pisces, each with U+FE0E to ask for the text (not emoji) presentation. */
const SIGNS = ['♈', '♉', '♊', '♋', '♌', '♍', '♎', '♏', '♐', '♑', '♒', '♓'].map((s) => `${s}︎`);

export interface EclipticRing {
  group: THREE.Group;
  /** Layer toggle for Plan 4. */
  visible: boolean;
  /** Resolves once the glyph atlas has been drawn with the loaded font. */
  ready: Promise<void>;
  setResolution(width: number, height: number): void;
}

/** A point on the ecliptic at longitude λ (degrees) and diagram radius r, in three space. */
function onEcliptic(lonDeg: number, r: number): THREE.Vector3 {
  const l = (lonDeg * Math.PI) / 180;
  return toThree(vec(r * Math.cos(l), r * Math.sin(l), 0));
}

function circle(radius: number, material: LineMaterial): Line2 {
  const positions: number[] = [];
  const steps = 720;
  for (let i = 0; i <= steps; i++) {
    const p = onEcliptic((360 * i) / steps, radius);
    positions.push(p.x, p.y, p.z);
  }
  const geometry = new LineGeometry();
  geometry.setPositions(positions);
  geometry.setColors(plainInk(steps + 1));
  const line = new Line2(geometry, material);
  line.computeLineDistances();
  return line;
}

function ticks(material: LineMaterial): LineSegments2 {
  const positions: number[] = [];
  for (let d = 0; d < 360; d++) {
    const length = d % 30 === 0 ? RING_BAND : d % 10 === 0 ? 1.1 : d % 5 === 0 ? 0.7 : 0.35;
    const a = onEcliptic(d, ECLIPTIC_RING_RADIUS);
    const b = onEcliptic(d, ECLIPTIC_RING_RADIUS + length);
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z);
  }
  const geometry = new LineSegmentsGeometry();
  geometry.setPositions(positions);
  geometry.setColors(plainInk(720));
  return new LineSegments2(geometry, material);
}

// ---- Glyphs: one atlas, one draw call, camera-facing quads coloured by uInk ---------

const CELL = 128;
const COLS = 8;
const ROWS = 4;   // 12 signs + 12 numerals = 24 cells

async function drawAtlas(canvas: HTMLCanvasElement): Promise<void> {
  const family = '"Old Standard TT", "Apple Symbols", "Segoe UI Symbol", serif';
  try {
    await document.fonts.load(`${CELL * 0.6}px "Old Standard TT"`);
  } catch {
    // Fall back to whatever serif is available.
  }
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const labels = [...SIGNS, ...Array.from({ length: 12 }, (_, i) => String(i * 30))];
  labels.forEach((text, i) => {
    const x = (i % COLS) * CELL + CELL / 2;
    const y = Math.floor(i / COLS) * CELL + CELL / 2;
    ctx.font = `${i < 12 ? CELL * 0.72 : CELL * 0.5}px ${family}`;
    ctx.fillText(text, x, y + CELL * 0.04);
  });
}

function glyphs(shared: SharedUniforms): { mesh: THREE.Mesh; ready: Promise<void> } {
  const canvas = document.createElement('canvas');
  canvas.width = CELL * COLS;
  canvas.height = CELL * ROWS;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.NoColorSpace;
  texture.anisotropy = 4;

  const centres: number[] = [];
  const corners: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const quad = (centre: THREE.Vector3, size: number, cell: number) => {
    const base = centres.length / 3;
    const u0 = (cell % COLS) / COLS;
    const v1 = 1 - Math.floor(cell / COLS) / ROWS;   // canvas rows run down, uv v runs up
    const du = 1 / COLS, dv = 1 / ROWS;
    for (const [cx, cy] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) {
      centres.push(centre.x, centre.y, centre.z);
      corners.push(cx * size, cy * size);
      uvs.push(u0 + (cx + 0.5) * du, v1 - dv + (cy + 0.5) * dv);
    }
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  for (let k = 0; k < 12; k++) {
    quad(onEcliptic(15 + 30 * k, GLYPH_RADIUS), GLYPH_SIZE, k);
    // Numerals sit on each sign boundary, just outside the band, a little toward later longitude.
    quad(onEcliptic(30 * k + 1.1, NUMERAL_RADIUS), NUMERAL_SIZE, 12 + k);
  }
  const geometry = new THREE.BufferGeometry();
  // `position` is required by three for bounds; it holds the centres.
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(centres, 3));
  geometry.setAttribute('aCorner', new THREE.Float32BufferAttribute(corners, 2));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  geometry.boundingSphere!.radius += GLYPH_SIZE;

  const material = new THREE.ShaderMaterial({
    uniforms: { ...shared, uAtlas: { value: texture } },
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      attribute vec2 aCorner;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        mv.xy += aCorner;   // camera-facing, upright, world-sized (so it scales with zoom)
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uAtlas;
      uniform vec3 uInk;
      varying vec2 vUv;
      void main() {
        float a = texture2D(uAtlas, vUv).a;
        if (a < 0.01) discard;
        gl_FragColor = vec4(uInk, a);
      }
    `,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'zodiac-glyphs';
  const ready = drawAtlas(canvas).then(() => {
    texture.needsUpdate = true;
  });
  return { mesh, ready };
}

/** The graduated ecliptic ring: two circles, degree ticks, the twelve signs and their numerals. */
export function createEclipticRing(shared: SharedUniforms): EclipticRing {
  const group = new THREE.Group();
  group.name = 'ecliptic-ring';
  const circleMaterial = createInkLineMaterial(shared, { linewidth: 1.2, opacity: 0.9 });
  const tickMaterial = createInkLineMaterial(shared, { linewidth: 1, opacity: 0.85 });
  const { mesh, ready } = glyphs(shared);
  group.add(
    circle(ECLIPTIC_RING_RADIUS, circleMaterial),
    circle(ECLIPTIC_RING_RADIUS + RING_BAND, circleMaterial),
    ticks(tickMaterial),
    mesh,
  );
  group.traverse((o) => {
    o.renderOrder = 2;
  });

  return {
    group,
    ready,
    get visible() {
      return group.visible;
    },
    set visible(v: boolean) {
      group.visible = v;
    },
    setResolution(width, height) {
      circleMaterial.resolution.set(width, height);
      tickMaterial.resolution.set(width, height);
    },
  };
}
