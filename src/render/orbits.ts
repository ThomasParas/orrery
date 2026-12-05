import * as THREE from 'three';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import sbdb from '../../data/sbdb.json';
import type { BodyInfo, BodyKind } from '../sim/bodies';
import { galileanMoons, helio, makeTime } from '../sim/ephemeris';
import type { OrbitalElements } from '../sim/kepler';
import { circularMoonOffset } from '../sim/moons';
import { CIRCULAR, type SystemState } from '../sim/system';
import { length, sub, type Vec3 } from '../sim/vec';
import { keplerOrbitPath, moonOrbitPath, planetOrbitPath, type OrbitSegment } from './orbit-path';
import type { SolarSystem } from './solar-system';
import type { SharedUniforms } from './uniforms';

const ELEMENTS = sbdb.bodies as Record<string, OrbitalElements>;

/** Line opacity by kind (Pluto, a dwarf, is drawn as firmly as the planets). */
const OPACITY: Partial<Record<BodyKind, number>> = { planet: 0.85, dwarf: 0.85, moon: 0.55, minor: 0.5, comet: 0.6 };
const LINE_WIDTH_PX = 1.1;
/** Planet paths are rebuilt from true positions once the clock has moved this far. */
const PLANET_STALE_DAYS = 3652.5;
const MOON_STALE_DAYS = 365.25;

export interface Orbits {
  group: THREE.Group;
  /** Layer toggle for Plan 4. */
  visible: boolean;
  /** One object per body id (a Line2, or a group of Line2 segments for cut comet paths). */
  lines: Map<string, THREE.Object3D>;
  update(state: SystemState): void;
  /** Keep line widths in CSS pixels: call on resize with the canvas's CSS size. */
  setResolution(width: number, height: number): void;
}

interface Entry {
  info: BodyInfo;
  object: THREE.Object3D;
  /** Rebuild from the current state; absent for fixed Kepler orbits. */
  rebuild?: (state: SystemState) => void;
  builtAt: number;
  staleDays: number;
}

/** Fixed-seed 1D value noise, 0..1, for the faint hand-cut variation along a line. */
function hash1(i: number): number {
  let h = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function noise1(x: number): number {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return hash1(i) * (1 - u) + hash1(i + 1) * u;
}

/**
 * Vertex colours carry two numbers, not a colour: r is how far toward paper the ink is
 * lightened (5–15 %, by arc length), g is the fade alpha. The shader mixes the shared
 * uInk and uPaper, so theme fades reach the lines with no CPU work.
 */
function encode(points: readonly Vec3[], alpha: readonly number[] | null, seed: number): { positions: number[]; colors: number[] } {
  const positions: number[] = [];
  const colors: number[] = [];
  let s = 0;
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    if (i > 0) s += length(sub(p, points[i - 1]));
    positions.push(p.x, p.z, -p.y);   // sim → three, as in frame.ts
    const lighten = 0.05 + 0.1 * noise1(s * 0.6 + seed * 17.3);
    colors.push(lighten, alpha ? alpha[i] : 1, 0);
  }
  return { positions, colors };
}

function makeMaterial(shared: SharedUniforms, opacity: number): LineMaterial {
  const material = new LineMaterial({
    linewidth: LINE_WIDTH_PX,
    worldUnits: false,
    vertexColors: true,
    transparent: true,
    dashed: false,
    opacity,
    depthWrite: false,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uInk = shared.uInk;
    shader.uniforms.uPaper = shared.uPaper;
    shader.fragmentShader = 'uniform vec3 uInk;\nuniform vec3 uPaper;\n' + shader.fragmentShader
      .replace('#include <color_fragment>', 'diffuseColor.rgb = mix(uInk, uPaper, vColor.r);\nalpha *= vColor.g;')
      // Palette values are used raw everywhere else; no tone mapping or colour-space change.
      .replace('#include <tonemapping_fragment>', '')
      .replace('#include <colorspace_fragment>', '');
  };
  material.customProgramCacheKey = () => 'orrery-orbit-line';
  return material;
}

function setLine(line: Line2, points: readonly Vec3[], alpha: readonly number[] | null, seed: number): void {
  const { positions, colors } = encode(points, alpha, seed);
  const geometry = new LineGeometry();
  geometry.setPositions(positions);
  geometry.setColors(colors);
  line.geometry.dispose();
  line.geometry = geometry;
  line.computeLineDistances();
}

function moonOffsetFn(info: BodyInfo): ((t: number) => Vec3) | null {
  const src = info.source;
  if (src.kind === 'helio' && src.body === 'Moon') {
    return (ut) => {
      const time = makeTime(ut);
      return sub(helio('Moon', time), helio('Earth', time));
    };
  }
  if (src.kind === 'galilean') {
    return (ut) => {
      const time = makeTime(ut);
      return sub(galileanMoons(time)[src.moon], helio('Jupiter', time));
    };
  }
  if (src.kind === 'circular') {
    const moon = CIRCULAR.get(info.id);
    return moon ? (tt) => circularMoonOffset(moon, tt) : null;
  }
  return null;
}

export function createOrbits(shared: SharedUniforms, solar: SolarSystem): Orbits {
  const group = new THREE.Group();
  group.name = 'orbits';
  const lines = new Map<string, THREE.Object3D>();
  const materials = new Map<number, LineMaterial>();
  const materialFor = (opacity: number) => {
    let m = materials.get(opacity);
    if (!m) materials.set(opacity, (m = makeMaterial(shared, opacity)));
    return m;
  };
  const entries: Entry[] = [];

  let seed = 0;
  for (const view of solar.bodies.values()) {
    const info = view.info;
    const opacity = OPACITY[info.kind];
    if (opacity === undefined) continue;   // the Sun
    const material = materialFor(opacity);
    const lineSeed = ++seed;

    if (info.kind === 'moon') {
      const offsetAt = moonOffsetFn(info);
      const parent = info.parent ? solar.bodies.get(info.parent) : undefined;
      if (!offsetAt || !parent || info.orbitalPeriodDays === null) continue;
      const line = new Line2(new LineGeometry(), material);
      const period = info.orbitalPeriodDays;
      const usesTt = info.source.kind === 'circular';
      entries.push({
        info,
        object: line,
        builtAt: Number.NaN,
        staleDays: Math.max(period / 8, MOON_STALE_DAYS),
        rebuild: (state) => {
          const t = usesTt ? state.tt : state.ut;
          setLine(line, moonOrbitPath(offsetAt, period, t, parent.info.radiusKm), null, lineSeed);
        },
      });
      lines.set(info.id, line);
    } else if (info.source.kind === 'helio') {
      const line = new Line2(new LineGeometry(), material);
      entries.push({
        info,
        object: line,
        builtAt: Number.NaN,
        staleDays: Math.max((info.orbitalPeriodDays ?? 0) / 8, PLANET_STALE_DAYS),
        rebuild: (state) => setLine(line, planetOrbitPath(info, state.ut), null, lineSeed),
      });
      lines.set(info.id, line);
    } else if (info.source.kind === 'kepler') {
      const el = ELEMENTS[info.source.key];
      const segments: OrbitSegment[] = el ? keplerOrbitPath(el) : [];
      const holder = new THREE.Group();
      for (const s of segments) {
        const line = new Line2(new LineGeometry(), material);
        setLine(line, s.points, s.alpha, lineSeed);
        holder.add(line);
      }
      entries.push({ info, object: holder, builtAt: 0, staleDays: Number.POSITIVE_INFINITY });
      lines.set(info.id, holder);
    }
  }

  for (const e of entries) {
    e.object.name = `orbit:${e.info.id}`;
    e.object.renderOrder = 2;
    e.object.traverse((o) => {
      o.renderOrder = 2;
    });
    group.add(e.object);
  }

  return {
    group,
    lines,
    get visible() {
      return group.visible;
    },
    set visible(v: boolean) {
      group.visible = v;
    },
    update(state) {
      // Build anything never built; otherwise rebuild at most one stale path per frame.
      let stalest: Entry | null = null;
      let worst = 1;
      for (const e of entries) {
        if (!e.rebuild) continue;
        if (Number.isNaN(e.builtAt)) {
          e.rebuild(state);
          e.builtAt = state.ut;
          continue;
        }
        const age = Math.abs(state.ut - e.builtAt) / e.staleDays;
        if (age > worst) {
          worst = age;
          stalest = e;
        }
      }
      if (stalest?.rebuild) {
        stalest.rebuild(state);
        stalest.builtAt = state.ut;
      }

      for (const e of entries) {
        const view = solar.bodies.get(e.info.id);
        if (e.info.kind === 'moon') {
          const parent = e.info.parent ? solar.bodies.get(e.info.parent) : undefined;
          if (parent) e.object.position.copy(parent.object.position);
          e.object.visible = !!parent?.visible;
        } else {
          e.object.visible = view ? view.visible : true;
        }
      }
    },
    setResolution(width, height) {
      for (const m of materials.values()) m.resolution.set(width, height);
    },
  };
}
