import { vec, type Vec3 } from './vec';

/** Osculating heliocentric elements, ecliptic J2000 (as the JPL SBDB gives them). */
export interface OrbitalElements {
  e: number;      // eccentricity, 0 <= e < 1
  q: number;      // perihelion distance, AU
  i: number;      // inclination, degrees
  node: number;   // longitude of ascending node Ω, degrees
  peri: number;   // argument of perihelion ω, degrees
  tpJd: number;   // time of perihelion, JD TDB
}

/** Gaussian gravitational constant, radians per day for a = 1 AU. */
const GAUSS_K = 0.01720209895;
const RAD = Math.PI / 180;

export function periodDays(el: OrbitalElements): number {
  const a = el.q / (1 - el.e);
  return (2 * Math.PI * Math.pow(a, 1.5)) / GAUSS_K;
}

function solveKepler(meanAnomaly: number, e: number): number {
  const M = Math.atan2(Math.sin(meanAnomaly), Math.cos(meanAnomaly));
  let E = e < 0.8 ? M : Math.PI * Math.sign(M || 1);
  for (let i = 0; i < 60; i++) {
    const dE = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    E -= dE;
    if (Math.abs(dE) < 1e-14) break;
  }
  return E;
}

/** Heliocentric ecliptic-J2000 position (AU) at a TT/TDB Julian date. */
export function keplerPosition(el: OrbitalElements, jdTt: number): Vec3 {
  const a = el.q / (1 - el.e);
  const n = GAUSS_K / Math.pow(a, 1.5);
  const E = solveKepler(n * (jdTt - el.tpJd), el.e);
  const xp = a * (Math.cos(E) - el.e);
  const yp = a * Math.sqrt(1 - el.e * el.e) * Math.sin(E);

  const cO = Math.cos(el.node * RAD), sO = Math.sin(el.node * RAD);
  const cw = Math.cos(el.peri * RAD), sw = Math.sin(el.peri * RAD);
  const ci = Math.cos(el.i * RAD), si = Math.sin(el.i * RAD);
  return vec(
    (cO * cw - sO * sw * ci) * xp + (-cO * sw - sO * cw * ci) * yp,
    (sO * cw + cO * sw * ci) * xp + (-sO * sw + cO * cw * ci) * yp,
    sw * si * xp + cw * si * yp,
  );
}
