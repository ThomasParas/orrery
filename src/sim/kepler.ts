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

/**
 * Two-body elements from a heliocentric position (AU) and velocity (AU/day) at a TT Julian
 * date, in the same frame. Elliptic orbits only.
 */
export function elementsFromState(r: Vec3, v: Vec3, jdTt: number): OrbitalElements {
  const mu = GAUSS_K * GAUSS_K;
  const rLen = Math.hypot(r.x, r.y, r.z);
  const v2 = v.x * v.x + v.y * v.y + v.z * v.z;
  const h = vec(r.y * v.z - r.z * v.y, r.z * v.x - r.x * v.z, r.x * v.y - r.y * v.x);
  const hLen = Math.hypot(h.x, h.y, h.z);
  const rv = r.x * v.x + r.y * v.y + r.z * v.z;
  // Eccentricity vector: ((v² − μ/r) r − (r·v) v) / μ
  const k1 = v2 - mu / rLen;
  const ev = vec((k1 * r.x - rv * v.x) / mu, (k1 * r.y - rv * v.y) / mu, (k1 * r.z - rv * v.z) / mu);
  const e = Math.hypot(ev.x, ev.y, ev.z);
  const a = 1 / (2 / rLen - v2 / mu);
  const i = Math.acos(Math.max(-1, Math.min(1, h.z / hLen)));
  const node = Math.atan2(h.x, -h.y);
  // In-plane axes: nHat toward the ascending node, mHat = ĥ × nHat.
  const nHat = vec(Math.cos(node), Math.sin(node), 0);
  const hx = h.x / hLen, hy = h.y / hLen, hz = h.z / hLen;
  const mHat = vec(hy * nHat.z - hz * nHat.y, hz * nHat.x - hx * nHat.z, hx * nHat.y - hy * nHat.x);
  const peri = Math.atan2(ev.x * mHat.x + ev.y * mHat.y + ev.z * mHat.z, ev.x * nHat.x + ev.y * nHat.y);
  // True anomaly from the position, then eccentric and mean anomaly.
  const argLat = Math.atan2(r.x * mHat.x + r.y * mHat.y + r.z * mHat.z, r.x * nHat.x + r.y * nHat.y);
  const nu = argLat - peri;
  const E = 2 * Math.atan(Math.sqrt((1 - e) / (1 + e)) * Math.tan(nu / 2));
  const M = E - e * Math.sin(E);
  const n = GAUSS_K / Math.pow(a, 1.5);
  return { e, q: a * (1 - e), i: i / RAD, node: node / RAD, peri: peri / RAD, tpJd: jdTt - M / n };
}
