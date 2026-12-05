/** Pure screen-space picking for the sky: stars first, then constellation lines. */
export interface ScreenStar {
  index: number;
  x: number;
  y: number;
}
export interface ScreenSegment {
  index: number;
  ax: number;
  ay: number;
  bx: number;
  by: number;
}
export type SkyPick = { kind: 'star'; index: number } | { kind: 'constellation'; index: number } | null;

export const STAR_PICK_PX = 12;
export const LINE_PICK_PX = 8;

export function distanceToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSq = dx * dx + dy * dy;
  const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lengthSq));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

export function pickSky(stars: readonly ScreenStar[], segments: readonly ScreenSegment[], x: number, y: number): SkyPick {
  let best: SkyPick = null;
  let bestDistance = STAR_PICK_PX;
  for (const s of stars) {
    const d = Math.hypot(s.x - x, s.y - y);
    if (d <= bestDistance) {
      best = { kind: 'star', index: s.index };
      bestDistance = d;
    }
  }
  if (best) return best;
  bestDistance = LINE_PICK_PX;
  for (const s of segments) {
    const d = distanceToSegment(x, y, s.ax, s.ay, s.bx, s.by);
    if (d <= bestDistance) {
      best = { kind: 'constellation', index: s.index };
      bestDistance = d;
    }
  }
  return best;
}
