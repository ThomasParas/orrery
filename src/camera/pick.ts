/** A pickable thing projected to the screen (CSS px), with its distance along the view axis. */
export interface ScreenPoint {
  id: string;
  x: number;
  y: number;
  /** View-space depth; ≤ 0 is at or behind the camera. */
  depth: number;
  /** Projected drawn radius in CSS px. */
  radiusPx: number;
}

/** Nearest candidate within max(radiusPx, maxPx) of the click; ties go to the nearer depth. */
export function pickNearest(points: readonly ScreenPoint[], x: number, y: number, maxPx = 20): string | null {
  let best: ScreenPoint | null = null;
  let bestDistance = Infinity;
  for (const p of points) {
    if (!(p.depth > 0)) continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d > Math.max(p.radiusPx, maxPx)) continue;
    if (d < bestDistance || (d === bestDistance && best !== null && p.depth < best.depth)) {
      best = p;
      bestDistance = d;
    }
  }
  return best ? best.id : null;
}
