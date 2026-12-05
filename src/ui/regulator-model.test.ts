import { describe, expect, it } from 'vitest';
import { MAX_UT, MIN_UT, utFromCalendar } from '../sim/calendar';
import { Clock } from '../sim/clock';
import { CLAMP_MESSAGE } from './copy';
import { PRESET_INDICES, presetAriaLabel, presetText, pressedPreset, rateLine, rememberRun, resolveDateInput, spaceAction } from './regulator-model';

describe('presets', () => {
  it('runs from ten years backwards through pause to ten years forwards', () => {
    expect(PRESET_INDICES).toEqual([-6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6]);
    expect(PRESET_INDICES.map(presetText)).toEqual([
      '10 yr', '1 yr', '1 mo', '1 wk', '1 day', '1 hr', '▮▮', '1 hr', '1 day', '1 wk', '1 mo', '1 yr', '10 yr',
    ]);
  });
  it('spells each preset out for screen readers', () => {
    expect(presetAriaLabel(0)).toBe('Pause');
    expect(presetAriaLabel(2)).toBe('one day per second');
    expect(presetAriaLabel(-6)).toBe('ten years per second, backwards');
  });
});

describe('resolveDateInput', () => {
  it('accepts every format the calendar parses', () => {
    for (const text of ['14 Oct 1066', '1066-10-14', 'October 14, 1066', '44 BC', '1859', 'the 5th of December, 2026 · 21:30 GMT']) {
      expect(resolveDateInput(text).kind, text).toBe('ok');
    }
    const r = resolveDateInput('14 Oct 1066');
    expect(r.kind === 'ok' && r.ut).toBeCloseTo(utFromCalendar({ year: 1066, month: 10, day: 14, hour: 0, minute: 0 }), 9);
  });
  it('passes the parser’s message through for nonsense', () => {
    const r = resolveDateInput('next Tuesday');
    expect(r.kind).toBe('error');
    expect(r.kind === 'error' && r.message).toMatch(/Write a date like/);
    expect(resolveDateInput('10 Oct 1582').kind).toBe('error');
  });
  it('clamps a date beyond either bound to the nearest bound and says so', () => {
    const late = resolveDateInput('4000');
    expect(late).toEqual({ kind: 'clamped', ut: MAX_UT, message: CLAMP_MESSAGE });
    const early = resolveDateInput('5000 BC');
    expect(early).toEqual({ kind: 'clamped', ut: MIN_UT, message: CLAMP_MESSAGE });
  });
});

describe('rateLine', () => {
  it('spells the rate out, and says when the clock stopped at an edge', () => {
    const clock = new Clock(Date.UTC(2026, 11, 5));
    expect(rateLine(clock)).toBe('the present moment, in real time');
    clock.setSpeedIndex(-4);
    expect(rateLine(clock)).toBe('one month per second, backwards');
    clock.jumpTo(MAX_UT);
    clock.setSpeedIndex(3);
    expect(rateLine(clock)).toBe("paused, stopped at the edge of the orrery's range");
  });
});

describe('pressedPreset', () => {
  it('presses Now in Now mode, the running preset otherwise, and nothing at plain real time', () => {
    const clock = new Clock(0);
    expect(pressedPreset(clock)).toBe('now');
    clock.setSpeedIndex(-2);
    expect(pressedPreset(clock)).toBe(-2);
    clock.setSpeedIndex(0);
    expect(pressedPreset(clock)).toBe(0);
    clock.goNow(0);
    clock.jumpTo(100);
    expect(pressedPreset(clock)).toBe(null);
  });
});

describe('space bar', () => {
  it('pauses whatever is running, including Now mode', () => {
    const clock = new Clock(0);
    expect(spaceAction(clock, 'real')).toEqual({ kind: 'pause' });
    clock.setSpeedIndex(5);
    expect(spaceAction(clock, 5)).toEqual({ kind: 'pause' });
  });
  it('resumes the last thing that ran', () => {
    const clock = new Clock(0);
    clock.setSpeedIndex(0);
    expect(spaceAction(clock, -3)).toEqual({ kind: 'resume', run: -3 });
    expect(spaceAction(clock, 'real')).toEqual({ kind: 'resume', run: 'real' });
  });
  it('remembers the last non-zero speed, treating Now and plain real time as real time', () => {
    const clock = new Clock(0);
    expect(rememberRun(4, clock)).toBe('real');
    clock.setSpeedIndex(-2);
    expect(rememberRun('real', clock)).toBe(-2);
    clock.setSpeedIndex(0);
    expect(rememberRun(-2, clock)).toBe(-2);
    clock.jumpTo(5);
    clock.runRealTime();
    expect(rememberRun(-2, clock)).toBe('real');
  });
});
