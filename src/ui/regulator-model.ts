import { MAX_UT, MIN_UT, parseCalendarDate, utFromCalendar } from '../sim/calendar';
import { SPEEDS, type Clock } from '../sim/clock';
import { CLAMP_MESSAGE, REGULATOR, STOPPED_SUFFIX } from './copy';

/** The thirteen speed buttons, left to right: ten years backwards … pause … ten years forwards. */
export const PRESET_INDICES: readonly number[] = [-6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6];

type ClockView = Pick<Clock, 'isNow' | 'speedIndex' | 'stoppedAt' | 'describe'>;

/** What the clock last ran at: a preset index (never 0) or real-time pace. */
export type Run = number | 'real';

export function presetText(index: number): string {
  return index === 0 ? '▮▮' : SPEEDS[Math.abs(index) - 1].short;
}

export function presetAriaLabel(index: number): string {
  if (index === 0) return REGULATOR.pause;
  const label = `${SPEEDS[Math.abs(index) - 1].label} per second`;
  return index > 0 ? label : `${label}, backwards`;
}

export type DateResolution =
  | { kind: 'ok'; ut: number }
  | { kind: 'clamped'; ut: number; message: string }
  | { kind: 'error'; message: string };

/** A typed date → where to jump; a year beyond the range clamps to the nearest bound (spec §8). */
export function resolveDateInput(text: string): DateResolution {
  const parsed = parseCalendarDate(text);
  if (!parsed.ok) return { kind: 'error', message: parsed.error };
  const ut = utFromCalendar(parsed.date);
  if (ut > MAX_UT) return { kind: 'clamped', ut: MAX_UT, message: CLAMP_MESSAGE };
  if (ut < MIN_UT) return { kind: 'clamped', ut: MIN_UT, message: CLAMP_MESSAGE };
  return { kind: 'ok', ut };
}

export function rateLine(clock: ClockView): string {
  return clock.describe() + (clock.stoppedAt ? STOPPED_SUFFIX : '');
}

/** Which button reads as pressed: Now, a preset index, or none (real time after a jump). */
export function pressedPreset(clock: ClockView): number | 'now' | null {
  if (clock.isNow) return 'now';
  return clock.speedIndex;
}

export function rememberRun(previous: Run, clock: ClockView): Run {
  if (clock.isNow || clock.speedIndex === null) return 'real';
  return clock.speedIndex === 0 ? previous : clock.speedIndex;
}

export type SpaceAction = { kind: 'pause' } | { kind: 'resume'; run: Run };

/** Space pauses whatever runs (Now mode included) and resumes the last thing that ran. */
export function spaceAction(clock: ClockView, last: Run): SpaceAction {
  if (!clock.isNow && clock.speedIndex === 0) return { kind: 'resume', run: last };
  return { kind: 'pause' };
}
