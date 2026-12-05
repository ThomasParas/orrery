import sbdb from '../../data/sbdb.json';
import states from '../../data/moon-states.json';
import { BODIES, type BodyInfo } from './bodies';
import { calendarFromUt, MONTHS } from './calendar';
import { galileanMoons, helio, makeTime, spinAxis, type HelioBody } from './ephemeris';
import { keplerPosition, type OrbitalElements } from './kepler';
import { circularMoonOffset, type CircularMoon } from './moons';
import { add, vec, type Vec3 } from './vec';

export interface BodyState {
  id: string;
  /** Heliocentric ecliptic-J2000 position in AU, or null when the body is hidden. */
  helio: Vec3 | null;
  /** Why the body is hidden (comets outside their window). */
  hiddenReason: string | null;
  spin: { north: Vec3; spinDeg: number } | null;
}

export interface SystemState {
  ut: number;
  tt: number;
  bodies: Map<string, BodyState>;
}

type StateVector = { x: number; y: number; z: number; vx: number; vy: number; vz: number };
const ELEMENTS = sbdb.bodies as Record<string, OrbitalElements & { epochJd: number }>;
const MOON_STATES = states.moons as Record<string, StateVector>;
const SPIN_BODIES = new Set<HelioBody>(['Sun', 'Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto', 'Moon']);

/** Circular-orbit moons by id, seeded from their J2000 states (also used to draw their orbits). */
export const CIRCULAR = new Map<string, CircularMoon>(
  BODIES.flatMap((b): [string, CircularMoon][] => {
    if (b.source.kind !== 'circular') return [];
    const s = MOON_STATES[b.source.key];
    return [[b.id, { r0: vec(s.x, s.y, s.z), v0: vec(s.vx, s.vy, s.vz), epochTt: 0, periodDays: b.source.periodDays }]];
  }),
);

function monthYearOfJd(jd: number): string {
  const c = calendarFromUt(jd - 2451545);
  const year = c.year <= 0 ? `${1 - c.year} BC` : `${c.year}`;
  return `${MONTHS[c.month - 1]} ${year}`;
}

function cometWindow(b: BodyInfo, el: { epochJd: number }, jdTt: number): string | null {
  const half = (b.windowYears ?? 0) * 365.25;
  const near = monthYearOfJd(el.epochJd);
  if (jdTt < el.epochJd - half) return `Not shown before ${monthYearOfJd(el.epochJd - half)}: its orbit is only reliable near ${near}.`;
  if (jdTt > el.epochJd + half) return `Not shown after ${monthYearOfJd(el.epochJd + half)}: its orbit is only reliable near ${near}.`;
  return null;
}

export function computeSystem(ut: number): SystemState {
  const time = makeTime(ut);
  const tt = time.tt;
  const jdTt = tt + 2451545;
  const bodies = new Map<string, BodyState>();
  const galilean = galileanMoons(time);

  // Parents come before children in BODIES, so a parent's position is always ready.
  for (const b of BODIES) {
    let position: Vec3 | null = null;
    let hiddenReason: string | null = null;
    let spin: BodyState['spin'] = null;
    switch (b.source.kind) {
      case 'helio':
        position = b.source.body === 'Sun' ? vec(0, 0, 0) : helio(b.source.body, time);
        if (SPIN_BODIES.has(b.source.body)) spin = spinAxis(b.source.body, time);
        break;
      case 'galilean':
        position = galilean[b.source.moon];
        break;
      case 'circular': {
        const parent = bodies.get(b.parent!)!.helio!;
        position = add(parent, circularMoonOffset(CIRCULAR.get(b.id)!, tt));
        break;
      }
      case 'kepler': {
        const el = ELEMENTS[b.source.key];
        hiddenReason = b.kind === 'comet' ? cometWindow(b, el, jdTt) : null;
        position = hiddenReason ? null : keplerPosition(el, jdTt);
        break;
      }
    }
    bodies.set(b.id, { id: b.id, helio: position, hiddenReason, spin });
  }
  return { ut, tt, bodies };
}
