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

  it('resumes real-time pace where it stands with runRealTime (the space bar after a pause)', () => {
    const clock = new Clock(NOW);
    clock.setSpeedIndex(0);
    const ut = clock.ut;
    clock.runRealTime();
    expect(clock.isNow).toBe(false);
    expect(clock.speedIndex).toBe(null);
    expect(clock.rate).toBe(REAL_TIME_RATE);
    expect(clock.ut).toBe(ut);
    clock.tick(0.2, NOW + 999_999);
    expect(clock.ut).toBeCloseTo(ut + 0.2 * REAL_TIME_RATE, 12);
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

describe('Clock at the range bounds (review)', () => {
  it('refuses to run further forward once stopped at the end', () => {
    const clock = new Clock(NOW);
    clock.jumpTo(MAX_UT);
    clock.setSpeedIndex(3);
    expect(clock.speedIndex).toBe(0);
    expect(clock.stoppedAt).toBe('max');
    clock.setSpeedIndex(-3);
    expect(clock.speedIndex).toBe(-3);
    expect(clock.stoppedAt).toBe(null);
  });
  it('does not claim to have hit a bound when merely paused there', () => {
    const clock = new Clock(NOW);
    clock.setSpeedIndex(0);
    clock.jumpTo(MIN_UT);
    clock.tick(0.1, NOW);
    expect(clock.stoppedAt).toBe(null);
  });
});
