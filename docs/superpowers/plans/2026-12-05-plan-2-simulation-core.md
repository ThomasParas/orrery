# Plan 2: Simulation Core Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pure-TypeScript simulation for the orrery. It produces every body's true
heliocentric position (ecliptic J2000, AU) and spin for any UT moment from 3000 BC
to AD 3000. It also covers the clock, the historical calendar and the diagram scale
mapping. There is no rendering in this plan.

**Architecture:** `src/sim/` imports `astronomy-engine` and the JSON data files
only, never three.js.

- `system.ts` is the single entry point: `computeSystem(ut)` returns positions for
  all 33 bodies.
- The planets, the Moon and the Galilean moons come from Astronomy Engine.
- Asteroids and comets use `kepler.ts` with JPL SBDB elements.
- The minor moons use `moons.ts`: a circular orbit seeded from a JPL Horizons state
  vector at J2000.
- `scale.ts` maps true positions to diagram positions.
- The accuracy is checked in tests against JPL Horizons fixtures, fetched once and
  committed.

**Tech Stack:** TypeScript 7 strict, Vitest 5, astronomy-engine 2.1.19, and Node 24
`fetch` for the one-off data scripts.

**Spec:** `docs/superpowers/specs/2026-12-05-orrery-design.md` §4 (scale mapping)
and §6 (clock, calendar, positions, facts). Phase 0 is already built: this plan uses
its `package.json`, `tsconfig.json` and Vitest setup.

**Conventions:**

- `ut` is UT days since J2000, where J2000 is 2000-01-01 12:00 UTC (= JD 2451545.0).
- `tt` is Terrestrial Time days since J2000.
- JPL data is in TDB, which is treated as equal to TT.
- Vectors are `{ x, y, z }` in AU, in the J2000 mean ecliptic frame, which both
  Astronomy Engine `ECL` and JPL `ECLIPTIC` use.
- For regular expressions, use `String.prototype.match` only. A security hook
  rejects files that call the RegExp method named e-x-e-c.

---

## File structure

| File | Responsibility |
|---|---|
| `src/sim/vec.ts` | `Vec3` and vector maths (add, sub, scale, length, normalize, cross, dot, angle, rotate about an axis) |
| `src/sim/calendar.ts` | Calendar ⇄ UT; Julian before 1582-10-15; historian years; `parseDate`; `formatDate`; `MIN_UT`/`MAX_UT`; `utFromUnixMs` |
| `src/sim/clock.ts` | Simulated time: Now mode, speed presets both ways, bounds, frame cap, rate description |
| `src/sim/kepler.ts` | Elliptic elements (q, e, i, Ω, ω, tp) → ecliptic position at a TT Julian date |
| `src/sim/moons.ts` | Circular moon orbit from a J2000 state vector and a period |
| `src/sim/ephemeris.ts` | Astronomy Engine wrapper: heliocentric ecliptic vectors, the Galilean moons, spin axes, the constellation for a direction |
| `src/sim/bodies.ts` | The catalogue of 33 bodies: kind, parent, source, facts, tint, draft copy |
| `src/sim/system.ts` | `computeSystem(ut)`: every body's position, spin and visibility |
| `src/sim/scale.ts` | True → diagram distance; drawn radii; moon offsets; ring radius |
| `scripts/fetch-horizons.mjs` | One-off: Horizons fixtures and moon state vectors → `data/` |
| `scripts/fetch-sbdb.mjs` | One-off: SBDB orbital elements → `data/sbdb.json` |
| `data/horizons-fixtures.json`, `data/moon-states.json`, `data/sbdb.json` | Fetched data, committed |
| `DATA-SOURCES.md`, `docs/DECISIONS.md` | Sources and licences; judgment calls |
| `src/sim/*.test.ts`, `src/sim/test-helpers.ts` | Tests |

---

### Task 1: Install astronomy-engine and allow JSON imports

**Files:**
- Modify: `package.json` (via npm), `tsconfig.json`

- [ ] **Step 1: Install**

Run: `npm install astronomy-engine@2.1.19`
Expected: no `ERR!`, and `astronomy-engine` appears in `dependencies`.

- [ ] **Step 2: Add `"resolveJsonModule": true` to `compilerOptions` in `tsconfig.json`**

- [ ] **Step 3: Check the API names this plan relies on**

Run:
```bash
grep -nE "export declare function (HelioVector|MakeTime|Rotation_EQJ_ECL|Rotation_ECL_EQJ|RotateVector|JupiterMoons|RotationAxis|EquatorFromVector|Constellation)\b|export declare class (Vector|AstroTime)\b|export declare enum Body" node_modules/astronomy-engine/astronomy.d.ts
```
Expected: all eleven names are found. If a name differs, use the real name in every
later task, and note it in your report.

- [ ] **Step 4: Typecheck and commit**

```bash
npm run typecheck
git add package.json package-lock.json tsconfig.json
git commit -m "Add astronomy-engine; allow JSON imports

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Vector maths

**Files:**
- Create: `src/sim/vec.ts`
- Test: `src/sim/vec.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from 'vitest';
import { add, angleDeg, cross, dot, length, normalize, rotateAbout, scale, sub, vec } from './vec';

describe('vec', () => {
  it('adds, subtracts and scales', () => {
    expect(add(vec(1, 2, 3), vec(1, 1, 1))).toEqual(vec(2, 3, 4));
    expect(sub(vec(1, 2, 3), vec(1, 1, 1))).toEqual(vec(0, 1, 2));
    expect(scale(vec(1, -2, 3), 2)).toEqual(vec(2, -4, 6));
  });

  it('measures length, dot and cross', () => {
    expect(length(vec(3, 4, 12))).toBe(13);
    expect(dot(vec(1, 2, 3), vec(4, 5, 6))).toBe(32);
    expect(cross(vec(1, 0, 0), vec(0, 1, 0))).toEqual(vec(0, 0, 1));
  });

  it('normalizes, leaving the zero vector alone', () => {
    expect(length(normalize(vec(3, 4, 0)))).toBeCloseTo(1, 12);
    expect(normalize(vec(0, 0, 0))).toEqual(vec(0, 0, 0));
  });

  it('measures the angle between two vectors in degrees', () => {
    expect(angleDeg(vec(1, 0, 0), vec(0, 2, 0))).toBeCloseTo(90, 10);
    expect(angleDeg(vec(1, 0, 0), vec(1, 1e-9, 0))).toBeCloseTo(0, 6);
  });

  it('rotates about an axis by the right-hand rule', () => {
    const r = rotateAbout(vec(1, 0, 0), vec(0, 0, 1), Math.PI / 2);
    expect(r.x).toBeCloseTo(0, 12);
    expect(r.y).toBeCloseTo(1, 12);
    expect(r.z).toBeCloseTo(0, 12);
  });
});
```

- [ ] **Step 2: Run it and confirm it fails**

Run: `npx vitest run src/sim/vec.test.ts`
Expected: FAIL, `Failed to resolve import "./vec"`.

- [ ] **Step 3: Write `src/sim/vec.ts`**

```ts
export interface Vec3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export const vec = (x: number, y: number, z: number): Vec3 => ({ x, y, z });
export const add = (a: Vec3, b: Vec3): Vec3 => vec(a.x + b.x, a.y + b.y, a.z + b.z);
export const sub = (a: Vec3, b: Vec3): Vec3 => vec(a.x - b.x, a.y - b.y, a.z - b.z);
export const scale = (a: Vec3, k: number): Vec3 => vec(a.x * k, a.y * k, a.z * k);
export const dot = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z;
export const length = (a: Vec3): number => Math.hypot(a.x, a.y, a.z);
export const cross = (a: Vec3, b: Vec3): Vec3 =>
  vec(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);

export function normalize(a: Vec3): Vec3 {
  const len = length(a);
  return len === 0 ? a : scale(a, 1 / len);
}

export function angleDeg(a: Vec3, b: Vec3): number {
  // atan2 of |a×b| and a·b stays accurate for tiny angles, unlike acos.
  return (Math.atan2(length(cross(a, b)), dot(a, b)) * 180) / Math.PI;
}

/** Rodrigues' rotation of v about an axis by angle radians (right-hand rule). */
export function rotateAbout(v: Vec3, axis: Vec3, angle: number): Vec3 {
  const k = normalize(axis);
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return add(add(scale(v, c), scale(cross(k, v), s)), scale(k, dot(k, v) * (1 - c)));
}
```

- [ ] **Step 4: Run it and confirm it passes**

Run: `npx vitest run src/sim/vec.test.ts`
Expected: PASS, 5 tests.

- [ ] **Step 5: Commit**

```bash
git add src/sim/vec.ts src/sim/vec.test.ts
git commit -m "Vector maths for the simulation

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Calendar: dates ⇄ UT

These use the Meeus (*Astronomical Algorithms*, ch. 7) algorithms:

- Dates before 1582-10-15 are Julian; that date and later are Gregorian.
- `year` is astronomical (1 BC = 0, 44 BC = −43).

**Files:**
- Create: `src/sim/calendar.ts`
- Test: `src/sim/calendar.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from 'vitest';
import {
  MAX_UT, MIN_UT, calendarFromUt, formatDate, isValidCalendarDate, parseDate,
  utFromCalendar, utFromUnixMs, type CalendarDate,
} from './calendar';

const JD0 = 2451545.0;
const d = (year: number, month: number, day: number, hour = 0, minute = 0): CalendarDate =>
  ({ year, month, day, hour, minute });

describe('utFromCalendar (Meeus worked examples and known epochs)', () => {
  it.each([
    [d(2000, 1, 1, 12), 2451545.0],
    [d(1957, 10, 4, 19, 26.4), 2436116.31],     // Meeus 7.a: 1957 Oct 4.81
    [d(333, 1, 27, 12), 1842713.0],             // Meeus 7.b (Julian calendar)
    [d(-584, 5, 28, 15, 7.2), 1507900.13],      // Meeus: -584 May 28.63
    [d(1600, 1, 1), 2305447.5],
    [d(1000, 1, 1), 2086307.5],
    [d(-2999, 1, 1), 625673.5],                 // 3000 BC
    [d(3000, 1, 1), 2816787.5],
    [d(2026, 12, 5), 2461379.5],
  ])('%o is JD %d', (date, jd) => {
    expect(utFromCalendar(date) + JD0).toBeCloseTo(jd, 2);
  });

  it('switches calendars: 4 Oct 1582 (Julian) is the day before 15 Oct 1582 (Gregorian)', () => {
    expect(utFromCalendar(d(1582, 10, 15)) - utFromCalendar(d(1582, 10, 4))).toBe(1);
  });
});

describe('calendarFromUt', () => {
  it('inverts utFromCalendar across the whole range, to the minute', () => {
    const samples = [d(-2999, 1, 1), d(-43, 3, 15, 11, 0), d(1, 1, 1), d(1066, 10, 14, 9, 30),
      d(1582, 10, 4, 23, 59), d(1582, 10, 15), d(1900, 2, 28), d(2000, 2, 29, 6, 1), d(3000, 12, 31, 23, 59)];
    for (const date of samples) {
      expect(calendarFromUt(utFromCalendar(date))).toEqual(date);
    }
  });

  it('carries a time that rounds up to midnight into the next day', () => {
    const almost = utFromCalendar(d(2026, 12, 5, 23, 59)) + 59.9 / 86400;
    expect(calendarFromUt(almost)).toEqual(d(2026, 12, 6, 0, 0));
  });
});

describe('isValidCalendarDate', () => {
  it('follows the Julian leap rule before 1582 and the Gregorian after', () => {
    expect(isValidCalendarDate(d(1500, 2, 29))).toBe(true);   // Julian: every 4th year
    expect(isValidCalendarDate(d(1900, 2, 29))).toBe(false);  // Gregorian century rule
    expect(isValidCalendarDate(d(2000, 2, 29))).toBe(true);
  });

  it('rejects the ten days dropped in October 1582', () => {
    expect(isValidCalendarDate(d(1582, 10, 10))).toBe(false);
    expect(isValidCalendarDate(d(1582, 10, 4))).toBe(true);
  });

  it('rejects impossible fields', () => {
    expect(isValidCalendarDate(d(2000, 13, 1))).toBe(false);
    expect(isValidCalendarDate(d(2000, 4, 31))).toBe(false);
    expect(isValidCalendarDate(d(2000, 1, 1, 24, 0))).toBe(false);
  });
});

describe('range', () => {
  it('runs from 1 Jan 3000 BC to the last minute of AD 3000', () => {
    expect(calendarFromUt(MIN_UT)).toEqual(d(-2999, 1, 1));
    expect(calendarFromUt(MAX_UT)).toEqual(d(3000, 12, 31, 23, 59));
  });
});

describe('utFromUnixMs', () => {
  it('puts J2000 at 2000-01-01T12:00Z', () => {
    expect(utFromUnixMs(Date.UTC(2000, 0, 1, 12))).toBe(0);
    expect(utFromUnixMs(Date.UTC(2000, 0, 2, 12))).toBe(1);
  });
});

describe('parseDate', () => {
  it.each([
    ['1066-10-14', d(1066, 10, 14)],
    ['14 Oct 1066', d(1066, 10, 14)],
    ['14 October 1066', d(1066, 10, 14)],
    ['October 14, 1066', d(1066, 10, 14)],
    ['Sept 2 1752', d(1752, 9, 2)],
    ['1859', d(1859, 1, 1)],
    ['44 BC', d(-43, 1, 1)],
    ['15 March 44 BC', d(-43, 3, 15)],
    ['AD 79', d(79, 1, 1)],
    ['24 Aug 79 AD', d(79, 8, 24)],
    ['1969-07-20 20:17', d(1969, 7, 20, 20, 17)],
    ['20 July 1969 20:17 GMT', d(1969, 7, 20, 20, 17)],
    ['the 14th of October, 1066 · 09:30 GMT', d(1066, 10, 14, 9, 30)],
    ['  1 jan   2000  ', d(2000, 1, 1)],
  ])('reads %j', (text, expected) => {
    expect(parseDate(text)).toEqual({ ok: true, date: expected });
  });

  it.each(['', 'yesterday', '1582-10-10', '2000-02-30', '0 AD', '3001', '3001 BC', '14 Foo 1066', '25:00 1 Jan 2000'])(
    'refuses %j with a helpful message',
    (text) => {
      const result = parseDate(text);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.length).toBeGreaterThan(10);
    },
  );

  it('explains the range when a date is out of it', () => {
    const result = parseDate('3001');
    expect(result).toEqual({ ok: false, error: 'The orrery runs from 3000 BC to AD 3000.' });
  });
});

describe('formatDate', () => {
  it('writes dates in period style with GMT', () => {
    expect(formatDate(d(1066, 10, 14, 9, 30))).toBe('the 14th of October, 1066 · 09:30 GMT');
    expect(formatDate(d(-43, 3, 15, 12, 0))).toBe('the 15th of March, 44 BC · 12:00 GMT');
    expect(formatDate(d(79, 8, 24))).toBe('the 24th of August, AD 79 · 00:00 GMT');
  });

  it('uses the right ordinal suffixes', () => {
    const day = (n: number) => formatDate(d(2000, 1, n)).split(' ')[1];
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 31].map(day)).toEqual(
      ['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '23rd', '31st'],
    );
  });

  it('round-trips through parseDate', () => {
    const date = d(-2999, 6, 21, 4, 5);
    expect(parseDate(formatDate(date))).toEqual({ ok: true, date });
  });
});
```

- [ ] **Step 2: Run it and confirm it fails**

Run: `npx vitest run src/sim/calendar.test.ts`
Expected: FAIL, `Failed to resolve import "./calendar"`.

- [ ] **Step 3: Write `src/sim/calendar.ts`**

```ts
/** A civil date in GMT. `year` is astronomical: 1 BC is 0, 44 BC is -43. */
export interface CalendarDate {
  year: number;
  month: number;   // 1..12
  day: number;     // 1..31
  hour: number;    // 0..23
  minute: number;  // 0..59 (may be fractional on input)
}

export type ParseResult = { ok: true; date: CalendarDate } | { ok: false; error: string };

const JD_J2000 = 2451545.0;
const J2000_UNIX_MS = Date.UTC(2000, 0, 1, 12);
/** JD of 1582-10-15 00:00, the first Gregorian day. */
const GREGORIAN_START_JD = 2299160.5;

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December'] as const;

function isGregorian(year: number, month: number, day: number): boolean {
  if (year !== 1582) return year > 1582;
  if (month !== 10) return month > 10;
  return day >= 15;
}

function isLeapYear(year: number, gregorian: boolean): boolean {
  const mod = (a: number, n: number) => ((a % n) + n) % n;
  if (!gregorian) return mod(year, 4) === 0;
  return mod(year, 4) === 0 && (mod(year, 100) !== 0 || mod(year, 400) === 0);
}

function daysInMonth(year: number, month: number): number {
  const lengths = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (month === 2 && isLeapYear(year, isGregorian(year, 2, 1))) return 29;
  return lengths[month - 1];
}

export function isValidCalendarDate(c: CalendarDate): boolean {
  const whole = [c.year, c.month, c.day, c.hour].every(Number.isInteger);
  if (!whole || c.month < 1 || c.month > 12) return false;
  if (c.day < 1 || c.day > daysInMonth(c.year, c.month)) return false;
  if (c.year === 1582 && c.month === 10 && c.day > 4 && c.day < 15) return false;
  return c.hour >= 0 && c.hour <= 23 && c.minute >= 0 && c.minute < 60;
}

/** Meeus ch. 7: calendar date → Julian Day, minus J2000. */
export function utFromCalendar(c: CalendarDate): number {
  let y = c.year;
  let m = c.month;
  const dayFraction = c.day + (c.hour + c.minute / 60) / 24;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  let b = 0;
  if (isGregorian(c.year, c.month, c.day)) {
    const a = Math.floor(y / 100);
    b = 2 - a + Math.floor(a / 4);
  }
  const jd = Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + dayFraction + b - 1524.5;
  return jd - JD_J2000;
}

/** Meeus ch. 7: Julian Day → calendar date, rounded to the nearest minute. */
export function calendarFromUt(ut: number): CalendarDate {
  const jdMinutes = Math.round((ut + JD_J2000 + 0.5) * 1440);
  const z = Math.floor(jdMinutes / 1440);
  const minuteOfDay = jdMinutes - z * 1440;
  let a = z;
  if (z >= GREGORIAN_START_JD + 0.5) {
    const alpha = Math.floor((z - 1867216.25) / 36524.25);
    a = z + 1 + alpha - Math.floor(alpha / 4);
  }
  const b = a + 1524;
  const cc = Math.floor((b - 122.1) / 365.25);
  const dd = Math.floor(365.25 * cc);
  const e = Math.floor((b - dd) / 30.6001);
  const day = b - dd - Math.floor(30.6001 * e);
  const month = e < 14 ? e - 1 : e - 13;
  const year = month > 2 ? cc - 4716 : cc - 4715;
  return { year, month, day, hour: Math.floor(minuteOfDay / 60), minute: minuteOfDay % 60 };
}

export const MIN_UT = utFromCalendar({ year: -2999, month: 1, day: 1, hour: 0, minute: 0 });
export const MAX_UT = utFromCalendar({ year: 3000, month: 12, day: 31, hour: 23, minute: 59 });

export function utFromUnixMs(ms: number): number {
  return (ms - J2000_UNIX_MS) / 86_400_000;
}

function ordinal(n: number): string {
  const teen = n % 100 >= 11 && n % 100 <= 13;
  const suffix = teen ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th';
  return `${n}${suffix}`;
}

function yearText(year: number): string {
  if (year <= 0) return `${1 - year} BC`;
  return year < 1000 ? `AD ${year}` : `${year}`;
}

const pad2 = (n: number) => String(n).padStart(2, '0');

export function formatDate(c: CalendarDate): string {
  return `the ${ordinal(c.day)} of ${MONTHS[c.month - 1]}, ${yearText(c.year)} · ${pad2(c.hour)}:${pad2(Math.floor(c.minute))} GMT`;
}

const FORMAT_HELP = 'Write a date like "14 Oct 1066", "1066-10-14", "October 14, 1066" or "44 BC".';
const RANGE_ERROR = 'The orrery runs from 3000 BC to AD 3000.';

function monthFromName(name: string): number | null {
  const key = name.toLowerCase().slice(0, 3);
  const index = MONTHS.findIndex((m) => m.toLowerCase().startsWith(key));
  return name.length >= 3 && index >= 0 ? index + 1 : null;
}

export function parseDate(input: string): ParseResult {
  let text = input.replace(/·/g, ' ').replace(/\s+/g, ' ').trim();
  if (!text) return { ok: false, error: FORMAT_HELP };

  let hour = 0;
  let minute = 0;
  const time = text.match(/\s*\b(\d{1,2}):(\d{2})(?:\s*GMT)?$/i);
  if (time) {
    hour = Number(time[1]);
    minute = Number(time[2]);
    text = text.slice(0, time.index).trim();
  }

  let era: 'BC' | 'AD' | null = null;
  const eraMatch = text.match(/\b(BCE|BC|AD|CE)\b\.?/i);
  if (eraMatch) {
    era = /^b/i.test(eraMatch[1]) ? 'BC' : 'AD';
    text = (text.slice(0, eraMatch.index) + text.slice((eraMatch.index ?? 0) + eraMatch[0].length))
      .replace(/\s+/g, ' ').replace(/,\s*$/, '').trim();
  }

  let year: number | null = null;
  let month: number | null = 1;
  let day = 1;
  let isoYear = false;

  const iso = text.match(/^(-?\d{1,4})-(\d{1,2})-(\d{1,2})$/);
  const dayFirst = text.match(/^(?:the )?(\d{1,2})(?:st|nd|rd|th)?(?: of)? ([A-Za-z]+)\.?,? (\d{1,4})$/i);
  const monthFirst = text.match(/^([A-Za-z]+)\.? (\d{1,2})(?:st|nd|rd|th)?,? (\d{1,4})$/);
  const yearOnly = text.match(/^(\d{1,4})$/);

  if (iso) {
    year = Number(iso[1]);
    month = Number(iso[2]);
    day = Number(iso[3]);
    isoYear = true;
  } else if (dayFirst) {
    day = Number(dayFirst[1]);
    month = monthFromName(dayFirst[2]);
    year = Number(dayFirst[3]);
  } else if (monthFirst) {
    month = monthFromName(monthFirst[1]);
    day = Number(monthFirst[2]);
    year = Number(monthFirst[3]);
  } else if (yearOnly) {
    year = Number(yearOnly[1]);
  }

  if (year === null || month === null) return { ok: false, error: FORMAT_HELP };
  if (!isoYear || era) {
    if (year === 0) return { ok: false, error: 'There is no year 0: 1 BC is followed by AD 1.' };
    if (era === 'BC') year = 1 - year;
  }

  const date: CalendarDate = { year, month, day, hour, minute };
  if (!isValidCalendarDate(date)) {
    if (year === 1582 && month === 10 && day > 4 && day < 15) {
      return { ok: false, error: 'The 5th to the 14th of October 1582 never happened: the Gregorian calendar skipped them.' };
    }
    return { ok: false, error: FORMAT_HELP };
  }
  const ut = utFromCalendar(date);
  if (ut < MIN_UT || ut > MAX_UT) return { ok: false, error: RANGE_ERROR };
  return { ok: true, date };
}
```

- [ ] **Step 4: Run it and confirm it passes**

Run: `npx vitest run src/sim/calendar.test.ts`
Expected: PASS. If a `parseDate` case fails, fix the parser without loosening the
test, unless the test itself contradicts the spec (§6 Calendar). If so, report it.

- [ ] **Step 5: Commit**

```bash
git add src/sim/calendar.ts src/sim/calendar.test.ts
git commit -m "Calendar: Julian/Gregorian, BC years, parsing and period-style display

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Clock

**Files:**
- Create: `src/sim/clock.ts`
- Test: `src/sim/clock.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from 'vitest';
import { MAX_UT, MIN_UT, utFromUnixMs } from './calendar';
import { Clock, MAX_FRAME_SECONDS, REAL_TIME_RATE, SPEEDS } from './clock';

const NOW = Date.UTC(2026, 11, 5, 21, 30);

describe('Clock', () => {
  it('opens in Now mode at the present moment', () => {
    const clock = new Clock(NOW);
    expect(clock.isNow).toBe(true);
    expect(clock.ut).toBe(utFromUnixMs(NOW));
    expect(clock.describe()).toBe('the present moment, in real time');
  });

  it('follows the wall clock in Now mode instead of accumulating', () => {
    const clock = new Clock(NOW);
    clock.tick(5, NOW + 60_000);
    expect(clock.ut).toBe(utFromUnixMs(NOW + 60_000));
  });

  it('runs at each preset, both ways, in days per second', () => {
    expect(SPEEDS.map((s) => s.daysPerSecond)).toEqual([1 / 24, 1, 7, 30.436875, 365.25, 3652.5]);
    const clock = new Clock(NOW);
    clock.setSpeedIndex(3); // one week per second
    const start = clock.ut;
    clock.tick(0.1, NOW);
    expect(clock.ut - start).toBeCloseTo(0.7, 10);
    clock.setSpeedIndex(-3);
    clock.tick(0.1, NOW);
    expect(clock.ut - start).toBeCloseTo(0, 10);
    expect(clock.isNow).toBe(false);
  });

  it('describes the rate in words', () => {
    const clock = new Clock(NOW);
    clock.setSpeedIndex(4);
    expect(clock.describe()).toBe('one month per second');
    clock.setSpeedIndex(-6);
    expect(clock.describe()).toBe('ten years per second, backwards');
    clock.setSpeedIndex(0);
    expect(clock.describe()).toBe('paused');
  });

  it('steps through the presets with [ and ], stopping at the ends', () => {
    const clock = new Clock(NOW);
    clock.step(1);
    expect(clock.speedIndex).toBe(1);
    clock.setSpeedIndex(6);
    clock.step(1);
    expect(clock.speedIndex).toBe(6);
    clock.setSpeedIndex(-6);
    clock.step(-1);
    expect(clock.speedIndex).toBe(-6);
    const now = new Clock(NOW);
    now.step(-1);
    expect(now.speedIndex).toBe(0);
  });

  it('caps a long frame so returning to the tab does not leap', () => {
    const clock = new Clock(NOW);
    clock.setSpeedIndex(6);
    const start = clock.ut;
    clock.tick(30, NOW);
    expect(clock.ut - start).toBeCloseTo(3652.5 * MAX_FRAME_SECONDS, 6);
  });

  it('pauses at the range bounds and says which', () => {
    const clock = new Clock(NOW);
    clock.jumpTo(MAX_UT - 1);
    clock.setSpeedIndex(6);
    clock.tick(0.25, NOW);
    expect(clock.ut).toBe(MAX_UT);
    expect(clock.speedIndex).toBe(0);
    expect(clock.stoppedAt).toBe('max');
    clock.jumpTo(MIN_UT + 1);
    expect(clock.stoppedAt).toBe(null);
    clock.setSpeedIndex(-6);
    clock.tick(0.25, NOW);
    expect(clock.ut).toBe(MIN_UT);
    expect(clock.stoppedAt).toBe('min');
  });

  it('jumping from Now mode keeps time running at real-time pace', () => {
    const clock = new Clock(NOW);
    clock.jumpTo(0);
    expect(clock.isNow).toBe(false);
    expect(clock.rate).toBe(REAL_TIME_RATE);
    expect(clock.speedIndex).toBe(null);
    expect(clock.describe()).toBe('real time');
  });

  it('clamps jumps into the range', () => {
    const clock = new Clock(NOW);
    clock.jumpTo(MAX_UT + 100);
    expect(clock.ut).toBe(MAX_UT);
  });

  it('returns to the present with goNow', () => {
    const clock = new Clock(NOW);
    clock.setSpeedIndex(5);
    clock.tick(0.2, NOW);
    clock.goNow(NOW + 1000);
    expect(clock.isNow).toBe(true);
    expect(clock.ut).toBe(utFromUnixMs(NOW + 1000));
  });
});
```

- [ ] **Step 2: Run it and confirm it fails**

Run: `npx vitest run src/sim/clock.test.ts`
Expected: FAIL, `Failed to resolve import "./clock"`.

- [ ] **Step 3: Write `src/sim/clock.ts`**

```ts
import { MAX_UT, MIN_UT, utFromUnixMs } from './calendar';

export const SPEEDS = [
  { daysPerSecond: 1 / 24, label: 'one hour', short: '1 hr' },
  { daysPerSecond: 1, label: 'one day', short: '1 day' },
  { daysPerSecond: 7, label: 'one week', short: '1 wk' },
  { daysPerSecond: 30.436875, label: 'one month', short: '1 mo' },
  { daysPerSecond: 365.25, label: 'one year', short: '1 yr' },
  { daysPerSecond: 3652.5, label: 'ten years', short: '10 yr' },
] as const;

/** One simulated second per real second. */
export const REAL_TIME_RATE = 1 / 86_400;
/** Longest real time one frame may advance the clock by (tab switches, stalls). */
export const MAX_FRAME_SECONDS = 0.25;
const MAX_INDEX = SPEEDS.length;

/**
 * Simulated time in UT days since J2000.
 * speedIndex: 0 is paused; ±1..±6 pick SPEEDS[|i| - 1], negative runs backwards;
 * null means Now mode, or real-time pace after a jump.
 */
export class Clock {
  ut: number;
  rate = REAL_TIME_RATE;
  isNow = true;
  speedIndex: number | null = null;
  stoppedAt: 'min' | 'max' | null = null;

  constructor(nowMs: number) {
    this.ut = utFromUnixMs(nowMs);
  }

  tick(realSeconds: number, nowMs: number): void {
    if (this.isNow) {
      this.ut = utFromUnixMs(nowMs);
      return;
    }
    const dt = Math.min(Math.max(realSeconds, 0), MAX_FRAME_SECONDS);
    this.setUtClamped(this.ut + this.rate * dt);
  }

  setSpeedIndex(index: number): void {
    const i = Math.max(-MAX_INDEX, Math.min(MAX_INDEX, Math.trunc(index)));
    this.isNow = false;
    this.speedIndex = i;
    this.rate = i === 0 ? 0 : Math.sign(i) * SPEEDS[Math.abs(i) - 1].daysPerSecond;
    if (i !== 0) this.stoppedAt = null;
  }

  /** Move one preset faster forwards (+1) or backwards (-1). Now mode sits between 0 and +1. */
  step(direction: 1 | -1): void {
    const from = this.speedIndex ?? (direction > 0 ? 0 : 1);
    this.setSpeedIndex(from + direction);
  }

  jumpTo(ut: number): void {
    if (this.isNow) {
      this.isNow = false;
      this.speedIndex = null;
      this.rate = REAL_TIME_RATE;
    }
    this.stoppedAt = null;
    this.ut = Math.min(MAX_UT, Math.max(MIN_UT, ut));
  }

  goNow(nowMs: number): void {
    this.isNow = true;
    this.speedIndex = null;
    this.rate = REAL_TIME_RATE;
    this.stoppedAt = null;
    this.ut = utFromUnixMs(nowMs);
  }

  describe(): string {
    if (this.isNow) return 'the present moment, in real time';
    if (this.speedIndex === null) return 'real time';
    if (this.speedIndex === 0) return 'paused';
    const label = SPEEDS[Math.abs(this.speedIndex) - 1].label;
    return this.speedIndex > 0 ? `${label} per second` : `${label} per second, backwards`;
  }

  private setUtClamped(ut: number): void {
    if (ut >= MAX_UT || ut <= MIN_UT) {
      this.ut = ut >= MAX_UT ? MAX_UT : MIN_UT;
      this.stoppedAt = ut >= MAX_UT ? 'max' : 'min';
      this.speedIndex = 0;
      this.rate = 0;
      return;
    }
    this.ut = ut;
  }
}
```

- [ ] **Step 4: Run it and confirm it passes**

Run: `npx vitest run src/sim/clock.test.ts`
Expected: PASS, 10 tests.

- [ ] **Step 5: Commit**

```bash
git add src/sim/clock.ts src/sim/clock.test.ts
git commit -m "Clock: Now mode, presets both ways, bounds and frame cap

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Fetch JPL data (one-off scripts; network authorized for JPL only)

**Files:**
- Create: `scripts/fetch-horizons.mjs`, `scripts/fetch-sbdb.mjs`, `data/horizons-fixtures.json`, `data/moon-states.json`, `data/sbdb.json`, `DATA-SOURCES.md`

- [ ] **Step 1: Write `scripts/fetch-horizons.mjs`**

The script makes one request per body per time, so it needs no list syntax, and
pauses 1 s between requests to be polite.

```js
// One-off: fetch JPL Horizons heliocentric ecliptic-J2000 vectors (fixtures for tests)
// and planet-centred moon state vectors at J2000 (seeds for circular moon orbits).
// Usage: node scripts/fetch-horizons.mjs
import { writeFileSync } from 'node:fs';

const API = 'https://ssd.jpl.nasa.gov/api/horizons.api';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** TDB Julian dates for the fixtures (3000 BC … AD 3000; see calendar.test.ts). */
const EPOCHS = { '3000 BC': 625673.5, 'AD 1000': 2086307.5, 'AD 1600': 2305447.5, 'J2000': 2451545.0, '2026-12-05': 2461379.5, 'AD 3000': 2816787.5 };
const PLANETS = { Mercury: '199', Venus: '299', Earth: '399', Mars: '499', Jupiter: '599', Saturn: '699', Uranus: '799', Neptune: '899', Pluto: '999', Moon: '301' };
const ASTEROIDS = { vesta: '4;' };
const MOONS = {
  phobos: ['401', '499'], deimos: ['402', '499'],
  rhea: ['605', '699'], titan: ['606', '699'], iapetus: ['608', '699'],
  titania: ['703', '799'], oberon: ['704', '799'],
  triton: ['801', '899'], charon: ['901', '999'],
};

async function vector(command, center, jd) {
  const params = new URLSearchParams({
    format: 'json', COMMAND: `'${command}'`, OBJ_DATA: "'NO'", MAKE_EPHEM: "'YES'",
    EPHEM_TYPE: "'VECTORS'", CENTER: `'500@${center}'`, REF_PLANE: "'ECLIPTIC'",
    REF_SYSTEM: "'ICRF'", VEC_TABLE: "'2'", OUT_UNITS: "'AU-D'", CSV_FORMAT: "'YES'",
    TLIST: `'${jd}'`,
  });
  await sleep(1000);
  const response = await fetch(`${API}?${params}`);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const body = await response.json();
  const text = String(body.result ?? '');
  const start = text.indexOf('$$SOE');
  const end = text.indexOf('$$EOE');
  if (start < 0 || end < 0) throw new Error(text.slice(0, 400));
  const fields = text.slice(start + 5, end).trim().split(',').map((s) => s.trim());
  const [x, y, z, vx, vy, vz] = fields.slice(2, 8).map(Number);
  if (![x, y, z, vx, vy, vz].every(Number.isFinite)) throw new Error(`Unparsed: ${fields.join('|')}`);
  return { jdTdb: jd, x, y, z, vx, vy, vz };
}

const fixtures = { source: 'JPL Horizons API (DE441), heliocentric, ecliptic J2000, AU and AU/day, TDB', fetched: new Date().toISOString(), bodies: {}, failures: [] };
for (const [name, command] of Object.entries({ ...PLANETS, ...ASTEROIDS })) {
  fixtures.bodies[name] = [];
  for (const [label, jd] of Object.entries(EPOCHS)) {
    try {
      fixtures.bodies[name].push({ label, ...(await vector(command, '10', jd)) });
      console.log('ok', name, label);
    } catch (error) {
      fixtures.failures.push({ name, label, error: String(error.message ?? error).slice(0, 300) });
      console.warn('FAILED', name, label);
    }
  }
}
writeFileSync('data/horizons-fixtures.json', JSON.stringify(fixtures, null, 2) + '\n');

const moons = { source: 'JPL Horizons API, planet-centred state at J2000 (JD 2451545.0 TDB), ecliptic J2000, AU and AU/day', fetched: new Date().toISOString(), moons: {}, failures: [] };
for (const [name, [command, center]] of Object.entries(MOONS)) {
  try {
    moons.moons[name] = await vector(command, center, 2451545.0);
    console.log('ok', name);
  } catch (error) {
    moons.failures.push({ name, error: String(error.message ?? error).slice(0, 300) });
    console.warn('FAILED', name);
  }
}
writeFileSync('data/moon-states.json', JSON.stringify(moons, null, 2) + '\n');
```

- [ ] **Step 2: Write `scripts/fetch-sbdb.mjs`**

```js
// One-off: fetch osculating orbital elements from the JPL Small-Body Database.
// Usage: node scripts/fetch-sbdb.mjs
import { writeFileSync } from 'node:fs';

const API = 'https://ssd-api.jpl.nasa.gov/sbdb.api';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const OBJECTS = {
  ceres: '1', pallas: '2', juno: '3', vesta: '4',
  halley: '1P', encke: '2P', haleBopp: 'C/1995 O1', swiftTuttle: '109P', tempelTuttle: '55P',
};

const out = { source: 'JPL Small-Body Database API, osculating heliocentric ecliptic-J2000 elements (angles in degrees, q in AU, tp as JD TDB)', fetched: new Date().toISOString(), bodies: {}, failures: [] };
for (const [id, sstr] of Object.entries(OBJECTS)) {
  try {
    await sleep(1000);
    const response = await fetch(`${API}?${new URLSearchParams({ sstr })}`);
    const body = await response.json();
    if (!body.orbit) throw new Error(JSON.stringify(body).slice(0, 300));
    const el = Object.fromEntries(body.orbit.elements.map((e) => [e.name, Number(e.value)]));
    const elements = { epochJd: Number(body.orbit.epoch), e: el.e, q: el.q, i: el.i, node: el.om, peri: el.w, tpJd: el.tp };
    if (!Object.values(elements).every(Number.isFinite)) throw new Error(`Missing element: ${JSON.stringify(el)}`);
    out.bodies[id] = { fullname: body.object.fullname, ...elements };
    console.log('ok', id, body.object.fullname);
  } catch (error) {
    out.failures.push({ id, error: String(error.message ?? error).slice(0, 300) });
    console.warn('FAILED', id);
  }
}
writeFileSync('data/sbdb.json', JSON.stringify(out, null, 2) + '\n');
```

- [ ] **Step 3: Run both and read the failures**

Run: `node scripts/fetch-horizons.mjs && node scripts/fetch-sbdb.mjs`
Expected:

- `ok` lines for every planet at J2000 and 2026, every moon and every SBDB body.
- Some far-date fixtures may fail:
  - Pluto `999` before 1600 or after 2400 is outside its satellite ephemeris. If
    so, re-run those dates with `COMMAND '9'` (the Pluto barycentre), store them
    under `PlutoBarycenter`, and note it in `DATA-SOURCES.md`.
  - If `TLIST` is refused, check the Horizons API docs at
    https://ssd-api.jpl.nasa.gov/doc/horizons.html and fix the parameter.
- If SBDB returns a list of matches for a comet, use the record's designation from
  that list (for example `1P/Halley`).
- Leave nothing in `failures` that you could fix. Report what remains.

- [ ] **Step 4: Write `DATA-SOURCES.md`**

```markdown
# Data sources

| File | Source | Licence / terms | Fetched by |
|---|---|---|---|
| `data/horizons-fixtures.json` | JPL Horizons API (https://ssd.jpl.nasa.gov/horizons/), DE441, heliocentric ecliptic J2000 | NASA/JPL public data | `scripts/fetch-horizons.mjs` |
| `data/moon-states.json` | JPL Horizons API, planet-centred states at J2000 | NASA/JPL public data | `scripts/fetch-horizons.mjs` |
| `data/sbdb.json` | JPL Small-Body Database API (https://ssd-api.jpl.nasa.gov/doc/sbdb.html) | NASA/JPL public data | `scripts/fetch-sbdb.mjs` |
| planet and Moon positions (runtime) | Astronomy Engine 2.1.19 (VSOP87, NOVAS) | MIT | npm |
| body radii, periods, discovery facts in `src/sim/bodies.ts` | NASA Planetary Fact Sheets (https://nssdc.gsfc.nasa.gov/planetary/factsheet/), JPL SSD physical parameters (https://ssd.jpl.nasa.gov/) | NASA/JPL public data | hand-entered |
```

Add the fetch date from the JSON files, plus any substitutions from Step 3.

- [ ] **Step 5: Commit**

```bash
git add scripts/fetch-horizons.mjs scripts/fetch-sbdb.mjs data DATA-SOURCES.md
git commit -m "Fetch JPL Horizons fixtures, moon states and SBDB elements

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Kepler propagation

**Files:**
- Create: `src/sim/kepler.ts`
- Test: `src/sim/kepler.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from 'vitest';
import fixtures from '../../data/horizons-fixtures.json';
import sbdb from '../../data/sbdb.json';
import { keplerPosition, periodDays, type OrbitalElements } from './kepler';
import { angleDeg, length, vec } from './vec';

const circle: OrbitalElements = { e: 0, q: 1, i: 0, node: 0, peri: 0, tpJd: 2451545 };

describe('keplerPosition', () => {
  it('puts a circular orbit at q along +x at perihelion and 90° on after a quarter period', () => {
    const p0 = keplerPosition(circle, 2451545);
    expect(p0.x).toBeCloseTo(1, 12);
    expect(p0.y).toBeCloseTo(0, 12);
    const p1 = keplerPosition(circle, 2451545 + periodDays(circle) / 4);
    expect(angleDeg(p1, vec(0, 1, 0))).toBeCloseTo(0, 8);
  });

  it('a 1 AU circular orbit has a period of one sidereal year', () => {
    expect(periodDays(circle)).toBeCloseTo(365.2569, 2);
  });

  it('is at q at perihelion and Q = q(1+e)/(1-e) half a period later, even for Hale–Bopp', () => {
    for (const body of Object.values(sbdb.bodies)) {
      const el = body as OrbitalElements;
      expect(length(keplerPosition(el, el.tpJd))).toBeCloseTo(el.q, 9);
      const aphelion = (el.q * (1 + el.e)) / (1 - el.e);
      expect(length(keplerPosition(el, el.tpJd + periodDays(el) / 2)) / aphelion).toBeCloseTo(1, 9);
    }
  });

  it('matches Horizons for Vesta near the elements epoch (within 0.05°)', () => {
    const vesta = sbdb.bodies.vesta as OrbitalElements;
    const sample = fixtures.bodies.vesta.find((s) => s.label === '2026-12-05');
    expect(sample).toBeDefined();
    const p = keplerPosition(vesta, sample!.jdTdb);
    expect(angleDeg(p, vec(sample!.x, sample!.y, sample!.z))).toBeLessThan(0.05);
  });

  it('stays within 1° of Horizons for Vesta 27 years from the epoch', () => {
    const vesta = sbdb.bodies.vesta as OrbitalElements;
    const sample = fixtures.bodies.vesta.find((s) => s.label === 'J2000');
    const p = keplerPosition(vesta, sample!.jdTdb);
    expect(angleDeg(p, vec(sample!.x, sample!.y, sample!.z))).toBeLessThan(1);
  });
});
```

- [ ] **Step 2: Run it and confirm it fails**

Run: `npx vitest run src/sim/kepler.test.ts`
Expected: FAIL, `Failed to resolve import "./kepler"`.

- [ ] **Step 3: Write `src/sim/kepler.ts`**

```ts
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
```

- [ ] **Step 4: Run it and confirm it passes**

Run: `npx vitest run src/sim/kepler.test.ts`
Expected: PASS, 5 tests. If the far-from-epoch Vesta check fails, measure the
actual angle. If it's under 2°, raise the bound to 1.5× the measured value and add
an entry to `docs/DECISIONS.md` (create it with a `# Decisions` heading). Don't
touch the near-epoch bound.

- [ ] **Step 5: Commit**

```bash
git add src/sim/kepler.ts src/sim/kepler.test.ts
git add docs/DECISIONS.md 2>/dev/null || true
git commit -m "Kepler propagation for asteroids and comets

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 7: Circular moons

**Files:**
- Create: `src/sim/moons.ts`
- Test: `src/sim/moons.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from 'vitest';
import states from '../../data/moon-states.json';
import { circularMoonOffset, type CircularMoon } from './moons';
import { angleDeg, cross, length, normalize, vec } from './vec';

const prograde: CircularMoon = { r0: vec(1, 0, 0), v0: vec(0, 1, 0), epochTt: 0, periodDays: 4 };

describe('circularMoonOffset', () => {
  it('is at the seed position at the epoch', () => {
    expect(circularMoonOffset(prograde, 0)).toEqual(vec(1, 0, 0));
  });

  it('moves a quarter turn toward the seed velocity after a quarter period', () => {
    const p = circularMoonOffset(prograde, 1);
    expect(angleDeg(p, vec(0, 1, 0))).toBeLessThan(1e-9);
  });

  it('runs retrograde when the seed velocity says so (Triton)', () => {
    const retro: CircularMoon = { ...prograde, v0: vec(0, -1, 0) };
    expect(angleDeg(circularMoonOffset(retro, 1), vec(0, -1, 0))).toBeLessThan(1e-9);
  });

  it('keeps the radius and the orbital plane', () => {
    const p = circularMoonOffset(prograde, 2.7);
    expect(length(p)).toBeCloseTo(1, 12);
    expect(p.z).toBeCloseTo(0, 12);
  });

  it('every fetched moon state is a usable seed', () => {
    const names = ['phobos', 'deimos', 'rhea', 'titan', 'iapetus', 'titania', 'oberon', 'triton', 'charon'];
    for (const name of names) {
      const s = (states.moons as Record<string, { x: number; y: number; z: number; vx: number; vy: number; vz: number }>)[name];
      expect(s, name).toBeDefined();
      expect(length(cross(normalize(vec(s.x, s.y, s.z)), normalize(vec(s.vx, s.vy, s.vz)))), name).toBeGreaterThan(0.9);
    }
  });
});
```

- [ ] **Step 2: Run it and confirm it fails**

Run: `npx vitest run src/sim/moons.test.ts`
Expected: FAIL, `Failed to resolve import "./moons"`.

- [ ] **Step 3: Write `src/sim/moons.ts`**

```ts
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
```

- [ ] **Step 4: Run it and confirm it passes**

Run: `npx vitest run src/sim/moons.test.ts`
Expected: PASS, 5 tests.

- [ ] **Step 5: Commit**

```bash
git add src/sim/moons.ts src/sim/moons.test.ts
git commit -m "Circular moon orbits seeded from Horizons states

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 8: Ephemeris wrapper

**Files:**
- Create: `src/sim/ephemeris.ts`, `src/sim/test-helpers.ts`
- Test: `src/sim/ephemeris.test.ts`

- [ ] **Step 1: Write `src/sim/test-helpers.ts`**

```ts
import { MakeTime } from 'astronomy-engine';

/** UT (days since J2000) whose TT equals the given TT, by Astronomy Engine's own ΔT model. */
export function utFromTt(tt: number): number {
  let ut = tt;
  for (let i = 0; i < 5; i++) ut -= MakeTime(ut).tt - tt;
  return ut;
}
```

- [ ] **Step 2: Write the failing test**

```ts
import { describe, expect, it } from 'vitest';
import fixtures from '../../data/horizons-fixtures.json';
import { constellationOf, galileanMoons, helio, makeTime, spinAxis, type HelioBody } from './ephemeris';
import { utFromTt } from './test-helpers';
import { angleDeg, length, vec } from './vec';

/**
 * Bounds in degrees by epoch. Astronomy Engine claims about 1 arcminute near the present.
 * Far epochs get looser bounds. A failure means: measure, and if the error is a real
 * model limit, record it in docs/DECISIONS.md and loosen by at most 1.5x the measured value.
 */
const BOUND: Record<string, number> = {
  'AD 1600': 1 / 60, J2000: 1 / 60, '2026-12-05': 1 / 60,
  'AD 1000': 0.05, 'AD 3000': 0.05, '3000 BC': 0.2,
};
const BODIES: HelioBody[] = ['Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto', 'Moon'];

describe('helio() against JPL Horizons', () => {
  for (const body of BODIES) {
    const samples = (fixtures.bodies as Record<string, { label: string; jdTdb: number; x: number; y: number; z: number }[]>)[body] ?? [];
    for (const s of samples) {
      it(`${body} at ${s.label}`, () => {
        const p = helio(body, makeTime(utFromTt(s.jdTdb - 2451545)));
        const truth = vec(s.x, s.y, s.z);
        expect(angleDeg(p, truth)).toBeLessThan(BOUND[s.label]);
        expect(Math.abs(length(p) / length(truth) - 1)).toBeLessThan(1e-3);
      });
    }
  }

  it('has fixtures for every body at J2000 and 2026', () => {
    for (const body of BODIES) {
      const labels = ((fixtures.bodies as Record<string, { label: string }[]>)[body] ?? []).map((s) => s.label);
      expect(labels, body).toEqual(expect.arrayContaining(['J2000', '2026-12-05']));
    }
  });
});

describe('galileanMoons()', () => {
  it('places all four within 0.013 AU of Jupiter, in order of distance', () => {
    const time = makeTime(9835);
    const jupiter = helio('Jupiter', time);
    const moons = galileanMoons(time);
    const distances = (['io', 'europa', 'ganymede', 'callisto'] as const).map((m) => {
      const o = moons[m];
      return length(vec(o.x - jupiter.x, o.y - jupiter.y, o.z - jupiter.z));
    });
    expect(distances.every((dist) => dist > 0.002 && dist < 0.013)).toBe(true);
    expect([...distances].sort((a, b) => a - b)).toEqual(distances);
  });
});

describe('spinAxis()', () => {
  it("gives Earth's north pole 23.4° from the ecliptic pole", () => {
    const axis = spinAxis('Earth', makeTime(0));
    expect(angleDeg(axis.north, vec(0, 0, 1))).toBeCloseTo(23.44, 1);
  });

  it("gives Uranus's pole about 98° from the ecliptic pole (it rolls on its side)", () => {
    const axis = spinAxis('Uranus', makeTime(0));
    expect(angleDeg(axis.north, vec(0, 0, 1))).toBeGreaterThan(90);
  });
});

describe('constellationOf()', () => {
  it('names the constellation behind a body as seen from Earth', () => {
    const time = makeTime(0);
    const earth = helio('Earth', time);
    // At J2000 (1 Jan) the Sun stands in Sagittarius.
    expect(constellationOf(vec(-earth.x, -earth.y, -earth.z)).name).toBe('Sagittarius');
  });
});
```

- [ ] **Step 3: Run it and confirm it fails**

Run: `npx vitest run src/sim/ephemeris.test.ts`
Expected: FAIL, `Failed to resolve import "./ephemeris"`.

- [ ] **Step 4: Write `src/sim/ephemeris.ts`**

```ts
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
```

- [ ] **Step 5: Run it and confirm it passes**

Run: `npx vitest run src/sim/ephemeris.test.ts`
Expected: PASS. For any failing fixture:

1. Print the measured angle.
2. If it's a far epoch (or Pluto anywhere) and the error is within 1°, loosen that
   epoch's bound to 1.5× the measured value.
3. Log the body, epoch, measured error and new bound in `docs/DECISIONS.md`.

Never loosen the 1600–2026 bounds to fix the inner planets. A failure there means a
frame or time bug: ΔT, or a missing rotation.

- [ ] **Step 6: Commit**

```bash
git add src/sim/ephemeris.ts src/sim/ephemeris.test.ts src/sim/test-helpers.ts
git add docs/DECISIONS.md 2>/dev/null || true
git commit -m "Ephemeris wrapper checked against JPL Horizons

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 9: The body catalogue

The facts are hand-entered from the NASA Planetary Fact Sheets and JPL SSD (cited in
`DATA-SOURCES.md`). The descriptions are drafts in period voice, awaiting Thomas's
review. Parents must come before their children in the list: `computeSystem` relies
on it.

**Files:**
- Create: `src/sim/bodies.ts`
- Test: `src/sim/bodies.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from 'vitest';
import sbdb from '../../data/sbdb.json';
import states from '../../data/moon-states.json';
import { BODIES, bodyById } from './bodies';

describe('BODIES', () => {
  it('lists 33 bodies with unique ids', () => {
    expect(BODIES).toHaveLength(33);
    expect(new Set(BODIES.map((b) => b.id)).size).toBe(33);
  });

  it('gives every non-Sun body a parent listed before it', () => {
    BODIES.forEach((b, index) => {
      if (b.id === 'sun') {
        expect(b.parent).toBeNull();
        return;
      }
      const parentIndex = BODIES.findIndex((p) => p.id === b.parent);
      expect(parentIndex, b.id).toBeGreaterThanOrEqual(0);
      expect(parentIndex, b.id).toBeLessThan(index);
      expect(bodyById(b.parent!)).toBeDefined();
    });
  });

  it('backs every source with data', () => {
    for (const b of BODIES) {
      if (b.source.kind === 'kepler') expect((sbdb.bodies as Record<string, unknown>)[b.source.key], b.id).toBeDefined();
      if (b.source.kind === 'circular') expect((states.moons as Record<string, unknown>)[b.source.key], b.id).toBeDefined();
    }
  });

  it('gives every comet a visibility window, and nothing else one', () => {
    for (const b of BODIES) {
      expect(b.windowYears !== undefined, b.id).toBe(b.kind === 'comet');
    }
  });

  it('marks every description as a draft and keeps it short', () => {
    for (const b of BODIES) {
      expect(b.copyStatus, b.id).toBe('draft, awaiting review');
      expect(b.description.length, b.id).toBeGreaterThan(30);
      expect(b.description.length, b.id).toBeLessThan(260);
    }
  });

  it('uses #rrggbb tints and positive radii', () => {
    for (const b of BODIES) {
      expect(b.tint, b.id).toMatch(/^#[0-9a-f]{6}$/);
      expect(b.radiusKm, b.id).toBeGreaterThan(0);
    }
  });
});
```

- [ ] **Step 2: Run it and confirm it fails**

Run: `npx vitest run src/sim/bodies.test.ts`
Expected: FAIL, `Failed to resolve import "./bodies"`.

- [ ] **Step 3: Write `src/sim/bodies.ts`**

```ts
import type { GalileanMoon, HelioBody } from './ephemeris';

export type BodyKind = 'star' | 'planet' | 'dwarf' | 'moon' | 'minor' | 'comet';

export type BodySource =
  | { kind: 'helio'; body: HelioBody }
  | { kind: 'galilean'; moon: GalileanMoon }
  | { kind: 'circular'; key: string; periodDays: number }
  | { kind: 'kepler'; key: string };

export interface BodyInfo {
  id: string;
  name: string;
  kind: BodyKind;
  parent: string | null;
  source: BodySource;
  radiusKm: number;
  /** Sidereal orbital period in days (around the parent); null for the Sun. */
  orbitalPeriodDays: number | null;
  /** Sidereal rotation in hours; negative is retrograde; null if unknown or not shown. */
  rotationHours: number | null;
  discovered: { by: string; year: number } | null;   // null: known since antiquity
  tint: string;
  /** Comets only: shown within this many years of their elements' epoch. */
  windowYears?: number;
  description: string;
  copyStatus: 'draft, awaiting review';
}

const DRAFT = 'draft, awaiting review' as const;

export const BODIES: readonly BodyInfo[] = [
  { id: 'sun', name: 'The Sun', kind: 'star', parent: null, source: { kind: 'helio', body: 'Sun' }, radiusKm: 695700, orbitalPeriodDays: null, rotationHours: 609.12, discovered: null, tint: '#d9a441', copyStatus: DRAFT,
    description: 'The great luminary about which all the planets turn, a globe of fire some hundred and nine times the breadth of the Earth.' },
  { id: 'mercury', name: 'Mercury', kind: 'planet', parent: 'sun', source: { kind: 'helio', body: 'Mercury' }, radiusKm: 2439.7, orbitalPeriodDays: 87.969, rotationHours: 1407.6, discovered: null, tint: '#9c8f84', copyStatus: DRAFT,
    description: 'The swift messenger, nearest the Sun, seldom glimpsed but in the twilight, and completing his year in eighty-eight days.' },
  { id: 'venus', name: 'Venus', kind: 'planet', parent: 'sun', source: { kind: 'helio', body: 'Venus' }, radiusKm: 6051.8, orbitalPeriodDays: 224.701, rotationHours: -5832.5, discovered: null, tint: '#e3c98f', copyStatus: DRAFT,
    description: 'The Morning and the Evening Star, wrapped in perpetual cloud, whose transits across the Sun gave astronomers the measure of the heavens.' },
  { id: 'earth', name: 'The Earth', kind: 'planet', parent: 'sun', source: { kind: 'helio', body: 'Earth' }, radiusKm: 6371.0, orbitalPeriodDays: 365.256, rotationHours: 23.9345, discovered: null, tint: '#6f9bbf', copyStatus: DRAFT,
    description: 'Our own abode, the third planet from the Sun, attended by a single Moon and inclined upon its axis to give us the seasons.' },
  { id: 'mars', name: 'Mars', kind: 'planet', parent: 'sun', source: { kind: 'helio', body: 'Mars' }, radiusKm: 3389.5, orbitalPeriodDays: 686.98, rotationHours: 24.6229, discovered: null, tint: '#c2603a', copyStatus: DRAFT,
    description: 'The ruddy planet, whose polar snows wax and wane with its seasons, and upon which some observers fancy they see canals.' },
  { id: 'jupiter', name: 'Jupiter', kind: 'planet', parent: 'sun', source: { kind: 'helio', body: 'Jupiter' }, radiusKm: 69911, orbitalPeriodDays: 4332.59, rotationHours: 9.925, discovered: null, tint: '#c9935a', copyStatus: DRAFT,
    description: 'The giant of the system, belted with clouds and spinning in under ten hours, with four great moons first seen by Galileo.' },
  { id: 'saturn', name: 'Saturn', kind: 'planet', parent: 'sun', source: { kind: 'helio', body: 'Saturn' }, radiusKm: 58232, orbitalPeriodDays: 10759.22, rotationHours: 10.656, discovered: null, tint: '#d8bb7a', copyStatus: DRAFT,
    description: 'The ringed planet, outermost known to the ancients, girdled by a broad thin ring which Huygens first rightly described.' },
  { id: 'uranus', name: 'Uranus', kind: 'planet', parent: 'sun', source: { kind: 'helio', body: 'Uranus' }, radiusKm: 25362, orbitalPeriodDays: 30685.4, rotationHours: -17.24, discovered: { by: 'William Herschel', year: 1781 }, tint: '#8fc3c4', copyStatus: DRAFT,
    description: "Herschel's planet, found with his own telescope at Bath, the first world discovered since antiquity, rolling upon its side." },
  { id: 'neptune', name: 'Neptune', kind: 'planet', parent: 'sun', source: { kind: 'helio', body: 'Neptune' }, radiusKm: 24622, orbitalPeriodDays: 60189, rotationHours: 16.11, discovered: { by: 'Johann Galle, from the calculations of Le Verrier', year: 1846 }, tint: '#5d7fc0', copyStatus: DRAFT,
    description: 'A planet found by the pen before the telescope: its place was foretold from the wanderings of Uranus, and there it was.' },
  { id: 'pluto', name: 'Pluto', kind: 'dwarf', parent: 'sun', source: { kind: 'helio', body: 'Pluto' }, radiusKm: 1188.3, orbitalPeriodDays: 90560, rotationHours: -153.29, discovered: { by: 'Clyde Tombaugh', year: 1930 }, tint: '#c4a58a', copyStatus: DRAFT,
    description: 'A small and distant world unknown to the Victorians, found at Flagstaff in 1930 on a long and tilted path beyond Neptune.' },
  { id: 'moon', name: 'The Moon', kind: 'moon', parent: 'earth', source: { kind: 'helio', body: 'Moon' }, radiusKm: 1737.4, orbitalPeriodDays: 27.3217, rotationHours: 655.72, discovered: null, tint: '#a39e93', copyStatus: DRAFT,
    description: "The Earth's constant companion, ever turning the same face towards us, and governor of the tides." },
  { id: 'phobos', name: 'Phobos', kind: 'moon', parent: 'mars', source: { kind: 'circular', key: 'phobos', periodDays: 0.31891 }, radiusKm: 11.08, orbitalPeriodDays: 0.31891, rotationHours: null, discovered: { by: 'Asaph Hall', year: 1877 }, tint: '#8a8178', copyStatus: DRAFT,
    description: 'The nearer moon of Mars, which rises in the west and crosses the Martian sky twice in a single day.' },
  { id: 'deimos', name: 'Deimos', kind: 'moon', parent: 'mars', source: { kind: 'circular', key: 'deimos', periodDays: 1.26244 }, radiusKm: 6.2, orbitalPeriodDays: 1.26244, rotationHours: null, discovered: { by: 'Asaph Hall', year: 1877 }, tint: '#968c80', copyStatus: DRAFT,
    description: 'The lesser and farther moon of Mars, found by Hall at Washington in the same August as its brother.' },
  { id: 'io', name: 'Io', kind: 'moon', parent: 'jupiter', source: { kind: 'galilean', moon: 'io' }, radiusKm: 1821.6, orbitalPeriodDays: 1.769, rotationHours: null, discovered: { by: 'Galileo Galilei', year: 1610 }, tint: '#d6c26a', copyStatus: DRAFT,
    description: "The innermost of Galileo's four, whose eclipses behind Jupiter allowed Rømer to measure the speed of light." },
  { id: 'europa', name: 'Europa', kind: 'moon', parent: 'jupiter', source: { kind: 'galilean', moon: 'europa' }, radiusKm: 1560.8, orbitalPeriodDays: 3.551, rotationHours: null, discovered: { by: 'Galileo Galilei', year: 1610 }, tint: '#c9bba4', copyStatus: DRAFT,
    description: 'The second of the Medicean stars, the smallest of the four, bright and pale.' },
  { id: 'ganymede', name: 'Ganymede', kind: 'moon', parent: 'jupiter', source: { kind: 'galilean', moon: 'ganymede' }, radiusKm: 2634.1, orbitalPeriodDays: 7.155, rotationHours: null, discovered: { by: 'Galileo Galilei', year: 1610 }, tint: '#a89c8a', copyStatus: DRAFT,
    description: 'The greatest moon in the system, larger even than the planet Mercury.' },
  { id: 'callisto', name: 'Callisto', kind: 'moon', parent: 'jupiter', source: { kind: 'galilean', moon: 'callisto' }, radiusKm: 2410.3, orbitalPeriodDays: 16.689, rotationHours: null, discovered: { by: 'Galileo Galilei', year: 1610 }, tint: '#7d7266', copyStatus: DRAFT,
    description: 'The outermost and darkest of the four, keeping a stately sixteen-day round about its master.' },
  { id: 'rhea', name: 'Rhea', kind: 'moon', parent: 'saturn', source: { kind: 'circular', key: 'rhea', periodDays: 4.518 }, radiusKm: 763.8, orbitalPeriodDays: 4.518, rotationHours: null, discovered: { by: 'Giovanni Cassini', year: 1672 }, tint: '#b8b2a8', copyStatus: DRAFT,
    description: "One of the moons found by Cassini at Paris, the second greatest of Saturn's family." },
  { id: 'titan', name: 'Titan', kind: 'moon', parent: 'saturn', source: { kind: 'circular', key: 'titan', periodDays: 15.945 }, radiusKm: 2574.7, orbitalPeriodDays: 15.945, rotationHours: null, discovered: { by: 'Christiaan Huygens', year: 1655 }, tint: '#d1a35a', copyStatus: DRAFT,
    description: "Saturn's great moon, discovered by Huygens in the same years he divined the nature of the ring." },
  { id: 'iapetus', name: 'Iapetus', kind: 'moon', parent: 'saturn', source: { kind: 'circular', key: 'iapetus', periodDays: 79.3215 }, radiusKm: 734.5, orbitalPeriodDays: 79.3215, rotationHours: null, discovered: { by: 'Giovanni Cassini', year: 1671 }, tint: '#9a8e7e', copyStatus: DRAFT,
    description: 'A curious moon, bright on one side and dark upon the other, so that Cassini could see it only half its circuit.' },
  { id: 'titania', name: 'Titania', kind: 'moon', parent: 'uranus', source: { kind: 'circular', key: 'titania', periodDays: 8.706 }, radiusKm: 788.9, orbitalPeriodDays: 8.706, rotationHours: null, discovered: { by: 'William Herschel', year: 1787 }, tint: '#a8a49c', copyStatus: DRAFT,
    description: "The larger of Herschel's two moons of Uranus, named for the fairy queen of Shakespeare's Dream." },
  { id: 'oberon', name: 'Oberon', kind: 'moon', parent: 'uranus', source: { kind: 'circular', key: 'oberon', periodDays: 13.463 }, radiusKm: 761.4, orbitalPeriodDays: 13.463, rotationHours: null, discovered: { by: 'William Herschel', year: 1787 }, tint: '#9c9488', copyStatus: DRAFT,
    description: 'The outer of the two moons Herschel found, named for the fairy king, consort of Titania.' },
  { id: 'triton', name: 'Triton', kind: 'moon', parent: 'neptune', source: { kind: 'circular', key: 'triton', periodDays: 5.877 }, radiusKm: 1353.4, orbitalPeriodDays: 5.877, rotationHours: null, discovered: { by: 'William Lassell', year: 1846 }, tint: '#c7b9b0', copyStatus: DRAFT,
    description: 'Found by the brewer Lassell but seventeen days after Neptune itself, and circling its planet the wrong way about.' },
  { id: 'charon', name: 'Charon', kind: 'moon', parent: 'pluto', source: { kind: 'circular', key: 'charon', periodDays: 6.387 }, radiusKm: 606, orbitalPeriodDays: 6.387, rotationHours: null, discovered: { by: 'James Christy', year: 1978 }, tint: '#a39b93', copyStatus: DRAFT,
    description: "Pluto's companion, so large that the two turn about a point between them, like a pair of waltzers." },
  { id: 'ceres', name: 'Ceres', kind: 'minor', parent: 'sun', source: { kind: 'kepler', key: 'ceres' }, radiusKm: 469.7, orbitalPeriodDays: 1680, rotationHours: 9.07, discovered: { by: 'Giuseppe Piazzi', year: 1801 }, tint: '#9d968c', copyStatus: DRAFT,
    description: 'Found by Piazzi at Palermo on the first night of the century, and long counted among the planets.' },
  { id: 'pallas', name: 'Pallas', kind: 'minor', parent: 'sun', source: { kind: 'kepler', key: 'pallas' }, radiusKm: 256, orbitalPeriodDays: 1686, rotationHours: 7.81, discovered: { by: 'Heinrich Olbers', year: 1802 }, tint: '#a09a92', copyStatus: DRAFT,
    description: 'The second of the small planets, found by the physician Olbers of Bremen on a steeply tilted path.' },
  { id: 'juno', name: 'Juno', kind: 'minor', parent: 'sun', source: { kind: 'kepler', key: 'juno' }, radiusKm: 127, orbitalPeriodDays: 1594, rotationHours: 7.21, discovered: { by: 'Karl Harding', year: 1804 }, tint: '#a39886', copyStatus: DRAFT,
    description: 'The third small planet, discovered by Harding at Lilienthal while charting the stars about the path of Ceres.' },
  { id: 'vesta', name: 'Vesta', kind: 'minor', parent: 'sun', source: { kind: 'kepler', key: 'vesta' }, radiusKm: 262.7, orbitalPeriodDays: 1325, rotationHours: 5.342, discovered: { by: 'Heinrich Olbers', year: 1807 }, tint: '#b0a898', copyStatus: DRAFT,
    description: 'The brightest of the small planets, at times visible to the unaided eye, the fourth to be found.' },
  { id: 'halley', name: "Halley's Comet", kind: 'comet', parent: 'sun', source: { kind: 'kepler', key: 'halley' }, radiusKm: 5.5, orbitalPeriodDays: 27510, rotationHours: null, discovered: { by: 'Edmond Halley, who foretold its return', year: 1705 }, tint: '#b9c4c9', windowYears: 250, copyStatus: DRAFT,
    description: 'The comet whose return Halley foretold for 1758, proving that comets too obey the law of gravitation.' },
  { id: 'encke', name: "Encke's Comet", kind: 'comet', parent: 'sun', source: { kind: 'kepler', key: 'encke' }, radiusKm: 2.4, orbitalPeriodDays: 1204, rotationHours: null, discovered: { by: 'Pierre Méchain', year: 1786 }, tint: '#b2bec2', windowYears: 60, copyStatus: DRAFT,
    description: 'A faint comet of the shortest known period, returning every three years and four months, whose orbit Encke computed.' },
  { id: 'haleBopp', name: 'Comet Hale–Bopp', kind: 'comet', parent: 'sun', source: { kind: 'kepler', key: 'haleBopp' }, radiusKm: 30, orbitalPeriodDays: 920000, rotationHours: null, discovered: { by: 'Alan Hale and Thomas Bopp', year: 1995 }, tint: '#c2cbd0', windowYears: 300, copyStatus: DRAFT,
    description: 'A great comet of modern times, plain to the naked eye for eighteen months, on a path some two and a half thousand years long.' },
  { id: 'swiftTuttle', name: 'Comet Swift–Tuttle', kind: 'comet', parent: 'sun', source: { kind: 'kepler', key: 'swiftTuttle' }, radiusKm: 13, orbitalPeriodDays: 48600, rotationHours: null, discovered: { by: 'Lewis Swift and Horace Tuttle', year: 1862 }, tint: '#b6c1c6', windowYears: 200, copyStatus: DRAFT,
    description: 'The parent of the Perseid meteors, whose dust the Earth meets each August.' },
  { id: 'tempelTuttle', name: 'Comet Tempel–Tuttle', kind: 'comet', parent: 'sun', source: { kind: 'kepler', key: 'tempelTuttle' }, radiusKm: 1.8, orbitalPeriodDays: 12130, rotationHours: null, discovered: { by: 'Wilhelm Tempel', year: 1865 }, tint: '#b4bfc4', windowYears: 100, copyStatus: DRAFT,
    description: 'The parent of the November Leonids, whose great storm of 1833 set America looking upward.' },
];

const BY_ID = new Map(BODIES.map((b) => [b.id, b]));

export function bodyById(id: string): BodyInfo | undefined {
  return BY_ID.get(id);
}
```

- [ ] **Step 4: Run it and confirm it passes**

Run: `npx vitest run src/sim/bodies.test.ts`
Expected: PASS, 6 tests.

- [ ] **Step 5: Log the judgment calls**

Append these to `docs/DECISIONS.md` (create it with a `# Decisions` heading if it
doesn't exist):

- **Comet windows** in years either side of each SBDB elements epoch:
  - Halley 250, Hale–Bopp 300, Swift–Tuttle 200 (long periods, weakly perturbed)
  - Tempel–Tuttle 100
  - Encke 60 (short period, strongly perturbed by Jupiter)
  - These are hand-chosen for a decorative level of accuracy.
- **Minor moons** run on circular orbits seeded from Horizons states at J2000.
  They're accurate near 2000, and their phase drifts slowly far from it, because
  nodal precession isn't modelled.
- **Ceres, Pallas, Juno and Vesta** are kind `minor` and appear under "The Minor
  Planets", in keeping with Victorian usage.
- **Body copy** is drafted in period voice and awaits Thomas's review.

- [ ] **Step 6: Commit**

```bash
git add src/sim/bodies.ts src/sim/bodies.test.ts docs/DECISIONS.md
git commit -m "Body catalogue: 33 bodies with facts and draft period copy

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 10: computeSystem

**Files:**
- Create: `src/sim/system.ts`
- Test: `src/sim/system.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from 'vitest';
import sbdb from '../../data/sbdb.json';
import { BODIES } from './bodies';
import { computeSystem } from './system';
import { length, sub } from './vec';

describe('computeSystem', () => {
  const now = computeSystem(9835); // 2026-12-05 12:00 UT

  it('returns a state for every body', () => {
    expect(now.bodies.size).toBe(BODIES.length);
  });

  it('puts the Sun at the origin and Earth about 1 AU out', () => {
    expect(now.bodies.get('sun')!.helio).toEqual({ x: 0, y: 0, z: 0 });
    expect(length(now.bodies.get('earth')!.helio!)).toBeCloseTo(0.985, 1);
  });

  it('keeps every moon close to its parent', () => {
    for (const b of BODIES.filter((x) => x.kind === 'moon')) {
      const moon = now.bodies.get(b.id)!.helio!;
      const parent = now.bodies.get(b.parent!)!.helio!;
      expect(length(sub(moon, parent)), b.id).toBeLessThan(0.03);
    }
  });

  it('hides a comet outside its window and shows it inside', () => {
    const halley = sbdb.bodies.halley;
    const epochUt = halley.epochJd - 2451545;
    expect(computeSystem(epochUt).bodies.get('halley')!.helio).not.toBeNull();
    expect(computeSystem(epochUt + 300 * 365.25).bodies.get('halley')!.helio).toBeNull();
    expect(computeSystem(epochUt - 300 * 365.25).bodies.get('halley')!.hiddenReason).toMatch(/before|after/);
  });

  it('gives spin axes for the Sun, the planets, Pluto and the Moon', () => {
    for (const id of ['sun', 'mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto', 'moon']) {
      expect(now.bodies.get(id)!.spin, id).not.toBeNull();
    }
  });

  it('works at both ends of the range', () => {
    for (const ut of [-1826210, 365242]) {
      const s = computeSystem(ut);
      expect(length(s.bodies.get('neptune')!.helio!)).toBeGreaterThan(29);
    }
  });

  it('computes all 33 bodies in well under a frame', () => {
    const start = performance.now();
    for (let i = 0; i < 20; i++) computeSystem(9835 + i * 0.37);
    expect((performance.now() - start) / 20).toBeLessThan(8);
  });
});
```

- [ ] **Step 2: Run it and confirm it fails**

Run: `npx vitest run src/sim/system.test.ts`
Expected: FAIL, `Failed to resolve import "./system"`.

- [ ] **Step 3: Write `src/sim/system.ts`**

```ts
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

const CIRCULAR = new Map<string, CircularMoon>(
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
```

- [ ] **Step 4: Run it and confirm it passes**

Run: `npx vitest run src/sim/system.test.ts`
Expected: PASS, 7 tests.

- [ ] **Step 5: Commit**

```bash
git add src/sim/system.ts src/sim/system.test.ts
git commit -m "computeSystem: all 33 bodies, comet windows, spin axes

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 11: Diagram scale

The constants follow spec §4:

- Distance: `d' = 10·√d` (Earth at 10 units, Neptune about 55, Pluto at most 70).
- Radius: `R' = 0.0036·R_km^0.4`, at least 0.03. The Sun is fixed at 0.9.
- Moon distance from its parent: `R'_parent · (1 + 0.5·√(a / R_parent))`.
- Ecliptic ring: radius 76.

**Files:**
- Create: `src/sim/scale.ts`
- Test: `src/sim/scale.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from 'vitest';
import { BODIES } from './bodies';
import { DISTANCE_K, ECLIPTIC_RING_RADIUS, diagramDistance, diagramPosition, drawnRadius, moonOffset } from './scale';
import { computeSystem } from './system';
import { angleDeg, length, sub, vec } from './vec';

describe('scale', () => {
  it('compresses distance by a square root and keeps direction exactly', () => {
    const p = vec(4, 0, 0);
    expect(diagramPosition(p)).toEqual(vec(2 * DISTANCE_K, 0, 0));
    const q = vec(1.2, -3.4, 0.5);
    expect(angleDeg(diagramPosition(q), q)).toBeLessThan(1e-9);
    expect(diagramDistance(1)).toBe(DISTANCE_K);
  });

  it('keeps the order of distances', () => {
    const distances = [0.39, 0.72, 1, 1.52, 5.2, 9.5, 19.2, 30, 49];
    const scaled = distances.map(diagramDistance);
    expect([...scaled].sort((a, b) => a - b)).toEqual(scaled);
  });

  it('puts the ecliptic ring outside Pluto at aphelion', () => {
    expect(ECLIPTIC_RING_RADIUS).toBeGreaterThan(diagramDistance(49.3));
  });

  it('draws bigger bodies bigger, with a floor for the smallest', () => {
    expect(drawnRadius(69911)).toBeGreaterThan(drawnRadius(6371));
    expect(drawnRadius(6.2)).toBe(0.03);
    expect(drawnRadius(695700, true)).toBe(0.9);
  });

  it('sets every moon clear of its drawn parent and in its true order', () => {
    const state = computeSystem(9835);
    const byParent = new Map<string, { id: string; trueDist: number; drawn: number }[]>();
    for (const b of BODIES.filter((x) => x.kind === 'moon')) {
      const parent = BODIES.find((p) => p.id === b.parent)!;
      const offset = sub(state.bodies.get(b.id)!.helio!, state.bodies.get(parent.id)!.helio!);
      const drawn = length(moonOffset(offset, parent.radiusKm));
      expect(drawn, b.id).toBeGreaterThan(drawnRadius(parent.radiusKm) + drawnRadius(b.radiusKm));
      const list = byParent.get(parent.id) ?? [];
      list.push({ id: b.id, trueDist: length(offset), drawn });
      byParent.set(parent.id, list);
    }
    for (const list of byParent.values()) {
      const byTrue = [...list].sort((a, b) => a.trueDist - b.trueDist).map((m) => m.id);
      const byDrawn = [...list].sort((a, b) => a.drawn - b.drawn).map((m) => m.id);
      expect(byDrawn).toEqual(byTrue);
    }
  });

  it("keeps the Moon's drawn orbit well inside the gap to Venus and Mars", () => {
    const moonDrawn = drawnRadius(6371) * (1 + 0.5 * Math.sqrt(384400 / 6371));
    expect(moonDrawn).toBeLessThan((diagramDistance(1) - diagramDistance(0.72)) / 2);
  });
});
```

- [ ] **Step 2: Run it and confirm it fails**

Run: `npx vitest run src/sim/scale.test.ts`
Expected: FAIL, `Failed to resolve import "./scale"`.

- [ ] **Step 3: Write `src/sim/scale.ts`**

```ts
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
```

- [ ] **Step 4: Run it and confirm it passes**

Run: `npx vitest run src/sim/scale.test.ts`
Expected: PASS, 6 tests. If "clear of its drawn parent" fails for Phobos (a/R ≈
2.8), the fix is to raise the constant 1 in `moonOffset` to 1.3, not to change the
test. Log it in `docs/DECISIONS.md`.

- [ ] **Step 5: Log the scale constants in `docs/DECISIONS.md`**

Add an entry with:

- `DISTANCE_K` 10
- `RADIUS_K` 0.0036 with power 0.4, a minimum of 0.03 and the Sun fixed at 0.9
- the moon formula
- the ring at 76

Say that they were chosen so Earth sits at 10, Neptune at about 55, and Pluto at
most about 70, and that they're to be tuned by eye in Plan 3.

- [ ] **Step 6: Full check and commit**

Run: `npm run typecheck && npm test`
Expected: everything passes.

```bash
git add src/sim/scale.ts src/sim/scale.test.ts docs/DECISIONS.md
git commit -m "Diagram scale: square-root distances, power-law radii, moon offsets

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```
