import {
  Body, Constellation, EquatorFromVector, HelioVector, JupiterMoons, MakeTime, RotateVector,
  RotationAxis, Rotation_ECL_EQJ, Rotation_EQJ_ECL, Vector, type AstroTime,
} from 'astronomy-engine';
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

/** Heliocentric position, ecliptic J2000, AU. */
export function helio(body: HelioBody, time: AstroTime): Vec3 {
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
