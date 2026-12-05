import { cross, rotateAbout, type Vec3 } from './vec';

/**
 * A moon on a circular orbit, seeded from its true planet-centred state at an epoch.
 * The orbital plane is r0 × v0, so retrograde moons need no special case.
 * Accurate near the epoch and approximate far from it (no nodal precession).
 */
export interface CircularMoon {
  r0: Vec3;          // planet-centred position at the epoch, AU, ecliptic J2000
  v0: Vec3;          // planet-centred velocity at the epoch (direction only matters)
  epochTt: number;   // TT days since J2000
  periodDays: number;
}

export function circularMoonOffset(moon: CircularMoon, tt: number): Vec3 {
  const angle = (2 * Math.PI * (tt - moon.epochTt)) / moon.periodDays;
  return rotateAbout(moon.r0, cross(moon.r0, moon.v0), angle);
}
