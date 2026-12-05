import { BODIES, type BodyInfo } from '../sim/bodies';
import { constellationOf } from '../sim/ephemeris';
import type { SystemState } from '../sim/system';
import { angleDeg, length, sub, type Vec3 } from '../sim/vec';
import { CARD } from './copy';
import { discoveryLine, formatDistance, formatPeriod, groupOf } from './format';

export interface CardFact {
  label: string;
  text: string;
}

/** Everything the info card shows, as plain text (spec §7). */
export interface CardModel {
  title: string;
  group: string;
  description: string;
  facts: CardFact[];
  discovery: string | null;
  constellation: string | null;
  /** Why a body is hidden (a comet outside its window), shown instead of its distances. */
  note: string | null;
}

/** A star as the card needs it: `dir` is a unit vector in the sim's ecliptic frame. */
export interface StarInput {
  hr: number;
  name: string | null;
  mag: number;
  dir: Vec3;
}

/** Bodies that can stand before a star or within a constellation, in BODIES order. */
const WANDERERS = BODIES.filter((b) => b.kind === 'star' || b.kind === 'planet' || b.kind === 'dwarf' || b.id === 'moon')
  .filter((b) => b.id !== 'earth');
const IN_FRONT_DEG = 15;

export function listNames(names: readonly string[]): string {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

function geocentric(state: SystemState, id: string): Vec3 | null {
  const p = state.bodies.get(id)?.helio;
  const earth = state.bodies.get('earth')?.helio;
  return p && earth ? sub(p, earth) : null;
}

export function bodyCard(info: BodyInfo, state: SystemState): CardModel {
  const s = state.bodies.get(info.id);
  const helio = s?.helio ?? null;
  const note = s?.hiddenReason ?? null;
  const facts: CardFact[] = [];
  let constellation: string | null = null;
  if (helio) {
    if (info.id !== 'sun') facts.push({ label: CARD.fromSun, text: formatDistance(length(helio)) });
    const geo = info.id === 'earth' ? null : geocentric(state, info.id);
    if (geo) {
      facts.push({ label: CARD.fromEarth, text: formatDistance(length(geo)) });
      constellation = CARD.liesIn(constellationOf(geo).name);
    }
  }
  if (info.orbitalPeriodDays !== null) {
    facts.push({ label: info.kind === 'moon' ? CARD.moonYear : CARD.year, text: formatPeriod(info.orbitalPeriodDays) });
  }
  if (info.rotationHours !== null) {
    const text = formatPeriod(Math.abs(info.rotationHours) / 24) + (info.rotationHours < 0 ? CARD.backwards : '');
    facts.push({ label: CARD.day, text });
  }
  return {
    title: info.name,
    group: groupOf(info),
    description: info.description,
    facts,
    discovery: discoveryLine(info),
    constellation,
    note,
  };
}

/** Typographic minus for negative magnitudes. */
const formatMagnitude = (mag: number) => mag.toFixed(2).replace('-', '−');

export function starCard(star: StarInput, state: SystemState): CardModel {
  const inFront = WANDERERS.filter((b) => {
    const geo = geocentric(state, b.id);
    return geo !== null && angleDeg(geo, star.dir) <= IN_FRONT_DEG;
  }).map((b) => b.name);
  return {
    title: star.name ?? `HR ${star.hr}`,
    group: CARD.starGroup,
    description: CARD.starNote,
    facts: [
      { label: CARD.magnitude, text: formatMagnitude(star.mag) },
      { label: CARD.inConstellation, text: constellationOf(star.dir).name },
      { label: CARD.inFront, text: inFront.length ? listNames(inFront) : CARD.nothingInFront },
    ],
    discovery: null,
    constellation: null,
    note: null,
  };
}

/** `id` is the IAU abbreviation (Astronomy Engine's symbol), so both halves of Serpens match "Ser". */
export function constellationCard(c: { id: string; name: string }, state: SystemState): CardModel {
  const within = WANDERERS.filter((b) => {
    const geo = geocentric(state, b.id);
    return geo !== null && constellationOf(geo).symbol === c.id;
  }).map((b) => b.name);
  return {
    title: c.name,
    group: CARD.constellationGroup,
    description: CARD.constellationNote,
    facts: [{ label: CARD.within, text: within.length ? listNames(within) : CARD.nothingWithin }],
    discovery: null,
    constellation: null,
    note: null,
  };
}
