import type { BodyInfo } from '../sim/bodies';
import { helio, makeTime } from '../sim/ephemeris';
import { keplerPosition, periodDays, type OrbitalElements } from '../sim/kepler';
import { diagramPosition, ECLIPTIC_RING_RADIUS, moonOffset } from '../sim/scale';
import { length, type Vec3 } from '../sim/vec';

/** One unbroken run of an orbit, in diagram space (sim axes), with a per-point fade. */
export interface OrbitSegment {
  points: Vec3[];
  /** 1 inside the ecliptic ring, fading to 0 at the cut. */
  alpha: number[];
}

/**
 * A planet's (or Pluto's) path: true positions over one sidereal period centred on `ut`,
 * so the drawn ellipse is the real, slowly precessing one. First and last samples are a
 * whole period apart, so the loop closes.
 */
export function planetOrbitPath(body: BodyInfo, ut: number, samples = 256): Vec3[] {
  if (body.source.kind !== 'helio' || body.orbitalPeriodDays === null) {
    throw new Error(`planetOrbitPath needs a helio body with a period, got ${body.id}`);
  }
  const period = body.orbitalPeriodDays;
  const source = body.source.body;
  const points: Vec3[] = [];
  for (let i = 0; i < samples; i++) {
    const t = ut - period / 2 + (period * i) / (samples - 1);
    points.push(diagramPosition(helio(source, makeTime(t))));
  }
  return points;
}

/**
 * A Kepler orbit sampled by eccentric anomaly (dense near perihelion, where curvature is
 * greatest), from aphelion round through perihelion and back. Points beyond `maxDiagram`
 * are dropped; where the path leaves the drawing, an exact boundary point with alpha 0 ends
 * the segment, so long-period comets fade out at the ring rather than stopping short.
 */
export function keplerOrbitPath(
  elements: OrbitalElements,
  samples = 512,
  maxDiagram = ECLIPTIC_RING_RADIUS * 1.05,
): OrbitSegment[] {
  const n = (2 * Math.PI) / periodDays(elements);
  const e = elements.e;
  const at = (E: number): Vec3 => diagramPosition(keplerPosition(elements, elements.tpJd + (E - e * Math.sin(E)) / n));
  const fadeStart = Math.min(ECLIPTIC_RING_RADIUS, maxDiagram);
  const alphaOf = (d: number): number =>
    d <= fadeStart ? 1 : Math.min(1, Math.max(0, 1 - (d - fadeStart) / Math.max(maxDiagram - fadeStart, 1e-9)));

  /** The point between E0 (inside) and E1 (outside), or the reverse, where d = maxDiagram. */
  const boundary = (Ein: number, Eout: number): Vec3 => {
    let a = Ein, b = Eout;
    for (let k = 0; k < 60; k++) {
      const m = 0.5 * (a + b);
      if (length(at(m)) <= maxDiagram) a = m;
      else b = m;
    }
    return at(a);
  };

  const Es: number[] = [];
  const pts: Vec3[] = [];
  const inside: boolean[] = [];
  for (let i = 0; i < samples; i++) {
    const E = -Math.PI + (2 * Math.PI * i) / (samples - 1);
    const p = at(E);
    Es.push(E);
    pts.push(p);
    inside.push(length(p) <= maxDiagram);
  }

  const segments: OrbitSegment[] = [];
  let current: OrbitSegment | null = null;
  for (let i = 0; i < samples; i++) {
    if (!inside[i]) continue;
    if (!current) {
      current = { points: [], alpha: [] };
      if (i > 0) {
        current.points.push(boundary(Es[i], Es[i - 1]));
        current.alpha.push(0);
      }
    }
    current.points.push(pts[i]);
    current.alpha.push(alphaOf(length(pts[i])));
    if (i === samples - 1 || !inside[i + 1]) {
      if (i < samples - 1) {
        current.points.push(boundary(Es[i], Es[i + 1]));
        current.alpha.push(0);
      }
      segments.push(current);
      current = null;
    }
  }
  return segments;
}

/**
 * A moon's path around its parent, in diagram units relative to the parent: true
 * planet-centred offsets (AU) over one period centred on `tt`, each compressed with
 * `moonOffset`. First and last samples are a period apart, so the loop closes.
 */
export function moonOrbitPath(
  offsetAt: (tt: number) => Vec3,
  periodDays: number,
  tt: number,
  parentRadiusKm: number,
  samples = 128,
): Vec3[] {
  const points: Vec3[] = [];
  for (let i = 0; i < samples; i++) {
    const t = tt - periodDays / 2 + (periodDays * i) / (samples - 1);
    points.push(moonOffset(offsetAt(t), parentRadiusKm));
  }
  return points;
}
