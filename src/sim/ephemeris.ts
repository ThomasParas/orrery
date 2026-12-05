import {
  Body, Constellation, EquatorFromVector, HelioVector, JupiterMoons, MakeTime, RotateVector,
  RotationAxis, Rotation_ECL_EQJ, Rotation_EQJ_ECL, Vector, type AstroTime,
} from 'astronomy-engine';
import plutoNodes from '../../data/pluto-nodes.json';
import { elementsFromState, keplerPosition } from './kepler';
import { vec, type Vec3 } from './vec';

export type HelioBody = 'Sun' | 'Mercury' | 'Venus' | 'Earth' | 'Mars' | 'Jupiter' | 'Saturn' | 'Uranus' | 'Neptune' | 'Pluto' | 'Moon';
export type GalileanMoon = 'io' | 'europa' | 'ganymede' | 'callisto';

const EQJ_TO_ECL = Rotation_EQJ_ECL();
const ECL_TO_EQJ = Rotation_ECL_EQJ();

export function makeTime(ut: number): AstroTime {
  return MakeTime(ut);
}

function toEcliptic(v: { x: number; y: number; z: number }, time: AstroTime): Vec3 {
  const r = RotateVector(EQJ_TO_ECL, new Vector(v.x, v.y, v.z, time));
  return vec(r.x, r.y, r.z);
}

/** Astronomy Engine's own Pluto table starts here (TT days since J2000, about AD 1). */
const PLUTO_TABLE_START_TT = -730000;
const PLUTO_NODES = plutoNodes.nodes as number[][];
const PLUTO_ELEMENTS = PLUTO_NODES.map(([tt, x, y, z, vx, vy, vz]) =>
  elementsFromState(vec(x, y, z), vec(vx, vy, vz), tt + 2451545));

/**
 * Before AD 1 Astronomy Engine integrates Pluto step by step from year 0 on every call
 * (up to ~110 ms at 3000 BC). Instead, take the nearest precomputed state (every
 * 10,000 days, data/pluto-nodes.json) and carry it forward as a two-body orbit.
 */
function earlyPluto(tt: number): Vec3 {
  const first = PLUTO_NODES[0][0];
  const step = plutoNodes.stepDays;
  const index = Math.max(0, Math.min(PLUTO_NODES.length - 1, Math.round((tt - first) / step)));
  return keplerPosition(PLUTO_ELEMENTS[index], tt + 2451545);
}

/** Heliocentric position, ecliptic J2000, AU. */
export function helio(body: HelioBody, time: AstroTime): Vec3 {
  if (body === 'Pluto' && time.tt < PLUTO_TABLE_START_TT) return earlyPluto(time.tt);
  return toEcliptic(HelioVector(Body[body], time), time);
}

/** Heliocentric positions of Io, Europa, Ganymede and Callisto. */
export function galileanMoons(time: AstroTime): Record<GalileanMoon, Vec3> {
  const jupiter = helio('Jupiter', time);
  const moons = JupiterMoons(time);
  const at = (m: { x: number; y: number; z: number }) => {
    const o = toEcliptic(m, time);
    return vec(jupiter.x + o.x, jupiter.y + o.y, jupiter.z + o.z);
  };
  return { io: at(moons.io), europa: at(moons.europa), ganymede: at(moons.ganymede), callisto: at(moons.callisto) };
}

/** North pole (unit vector, ecliptic J2000) and the prime meridian's spin angle in degrees. */
export function spinAxis(body: HelioBody, time: AstroTime): { north: Vec3; spinDeg: number } {
  const axis = RotationAxis(Body[body], time);
  return { north: toEcliptic(axis.north, time), spinDeg: axis.spin };
}

/** The constellation a direction points into, for a geocentric ecliptic-J2000 vector. */
export function constellationOf(geocentric: Vec3): { symbol: string; name: string } {
  const time = MakeTime(0);
  const eqj = RotateVector(ECL_TO_EQJ, new Vector(geocentric.x, geocentric.y, geocentric.z, time));
  const eq = EquatorFromVector(eqj);
  const info = Constellation(eq.ra, eq.dec);
  return { symbol: info.symbol, name: info.name };
}
