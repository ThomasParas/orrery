import { length, scale, type Vec3 } from './vec';

/** Diagram units per √AU: Earth sits at 10. */
export const DISTANCE_K = 10;
/** Radius of the graduated ecliptic ring, outside Pluto's aphelion (10·√49.3 ≈ 70.2). */
export const ECLIPTIC_RING_RADIUS = 76;
const RADIUS_K = 0.0036;
const RADIUS_POWER = 0.4;
const MIN_RADIUS = 0.03;
const SUN_RADIUS = 0.9;
const AU_KM = 149_597_870.7;

export function diagramDistance(au: number): number {
  return DISTANCE_K * Math.sqrt(au);
}

/** True heliocentric position (AU) → diagram position: compress distance, keep direction. */
export function diagramPosition(helio: Vec3): Vec3 {
  const d = length(helio);
  return d === 0 ? helio : scale(helio, diagramDistance(d) / d);
}

export function drawnRadius(radiusKm: number, isSun = false): number {
  if (isSun) return SUN_RADIUS;
  return Math.max(MIN_RADIUS, RADIUS_K * Math.pow(radiusKm, RADIUS_POWER));
}

/** True planet-centred offset (AU) → diagram offset, relative to the parent's drawn size. */
export function moonOffset(offset: Vec3, parentRadiusKm: number): Vec3 {
  const d = length(offset);
  if (d === 0) return offset;
  const ratio = (d * AU_KM) / parentRadiusKm;
  const drawn = drawnRadius(parentRadiusKm) * (1 + 0.5 * Math.sqrt(ratio));
  return scale(offset, drawn / d);
}
