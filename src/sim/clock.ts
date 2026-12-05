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
    if (this.rate === 0) return;
    const dt = Math.min(Math.max(realSeconds, 0), MAX_FRAME_SECONDS);
    this.setUtClamped(this.ut + this.rate * dt);
  }

  setSpeedIndex(index: number): void {
    const i = Math.max(-MAX_INDEX, Math.min(MAX_INDEX, Math.trunc(index)));
    this.isNow = false;
    // At a bound, refuse to run further past it: stay paused there and say why.
    if ((i > 0 && this.ut >= MAX_UT) || (i < 0 && this.ut <= MIN_UT)) {
      this.speedIndex = 0;
      this.rate = 0;
      this.stoppedAt = i > 0 ? 'max' : 'min';
      return;
    }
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

  /** Run at real-time pace from where the clock stands (not Now mode: no jump to the present). */
  runRealTime(): void {
    this.isNow = false;
    this.speedIndex = null;
    this.rate = REAL_TIME_RATE;
    this.stoppedAt = null;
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
