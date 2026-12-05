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

const FORMAT_HELP = 'Write a date like "14 Oct 1066", "1066-10-14", "October 14, 1066", "14/10/1066" or "44 BC".';
export const RANGE_ERROR = 'The orrery runs from 3000 BC to AD 3000.';

function monthFromName(name: string): number | null {
  const key = name.toLowerCase();
  if (key === 'sept') return 9;
  const index = MONTHS.findIndex((m) => m.toLowerCase().startsWith(key));
  return key.length >= 3 && index >= 0 ? index + 1 : null;
}

/** Parse a typed date without the range check (the regulator clamps out-of-range years). */
export function parseCalendarDate(input: string): ParseResult {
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
  const slashed = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{1,4})$/); // DD/MM/YYYY, day first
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
  } else if (slashed) {
    day = Number(slashed[1]);
    month = Number(slashed[2]);
    year = Number(slashed[3]);
  } else if (yearOnly) {
    year = Number(yearOnly[1]);
  }

  if (year === null || month === null) return { ok: false, error: FORMAT_HELP };
  // A negative ISO year is already astronomical; an era on top of it is contradictory.
  if (isoYear && era && year < 0) return { ok: false, error: FORMAT_HELP };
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
  return { ok: true, date };
}

export function parseDate(input: string): ParseResult {
  const parsed = parseCalendarDate(input);
  if (!parsed.ok) return parsed;
  const ut = utFromCalendar(parsed.date);
  if (ut < MIN_UT || ut > MAX_UT) return { ok: false, error: RANGE_ERROR };
  return parsed;
}
