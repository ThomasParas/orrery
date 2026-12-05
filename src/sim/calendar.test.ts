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
    ['14/10/1066', d(1066, 10, 14)],
    ['4/7/1776', d(1776, 7, 4)],
    ['01/01/2000', d(2000, 1, 1)],
    ['15/03/44 BC', d(-43, 3, 15)],
    ['20/07/1969 20:17', d(1969, 7, 20, 20, 17)],
  ])('reads %j', (text, expected) => {
    expect(parseDate(text)).toEqual({ ok: true, date: expected });
  });

  it.each(['', 'yesterday', '1582-10-10', '2000-02-30', '0 AD', '3001', '3001 BC', '14 Foo 1066', '25:00 1 Jan 2000', '10/14/1066', '31/02/2000', '14/10'])(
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

describe('parseDate edge cases (review)', () => {
  it('refuses an era after a negative ISO year instead of flipping it twice', () => {
    expect(parseDate('-43-03-15 BC').ok).toBe(false);
  });
  it('needs a real month name, not just its first three letters', () => {
    expect(parseDate('Junk 5, 2000').ok).toBe(false);
    expect(parseDate('Sept 2 1752')).toEqual({ ok: true, date: { year: 1752, month: 9, day: 2, hour: 0, minute: 0 } });
    expect(parseDate('Sep 2 1752').ok).toBe(true);
  });
});
