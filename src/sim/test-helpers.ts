import { MakeTime } from 'astronomy-engine';

/** UT (days since J2000) whose TT equals the given TT, by Astronomy Engine's own ΔT model. */
export function utFromTt(tt: number): number {
  let ut = tt;
  for (let i = 0; i < 5; i++) ut -= MakeTime(ut).tt - tt;
  return ut;
}
