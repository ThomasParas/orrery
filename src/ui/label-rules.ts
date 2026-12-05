import type { BodyInfo } from '../sim/bodies';

/** Beyond this camera distance (diagram units from the orbit target) only priority 3 shows. */
export const WIDE_VIEW_DISTANCE = 60;
/** A moon's label appears once its planet is drawn with a radius larger than this (CSS px). */
export const MOON_PARENT_PX = 12;
export const SELECTED_PRIORITY = 10;

export interface LabelContext {
  /** The selected body's id, if a body is selected. */
  selectedId: string | null;
  /** Camera distance from the point it orbits (the followed body, or the Sun). */
  cameraDistance: number;
  /** The parent's projected radius in CSS px (moons only; 0 otherwise). */
  parentRadiusPx: number;
}

/** Base importance: the Sun and planets 3, dwarfs, minor planets and comets 2, moons 1. */
export function baseImportance(info: BodyInfo): number {
  if (info.kind === 'star' || info.kind === 'planet') return 3;
  if (info.kind === 'moon') return 1;
  return 2;
}

/**
 * The label's layout priority, or null when it should not be shown at all
 * (spec §7 labels). Visibility on screen and overlap are decided elsewhere.
 */
export function labelPriority(info: BodyInfo, ctx: LabelContext): number | null {
  if (info.id === ctx.selectedId) return SELECTED_PRIORITY;
  const p = baseImportance(info);
  if (info.kind === 'star') return 3.5;   // rank 3, but the Sun's name wins a tie with Mercury's
  if (p === 3) return 3;
  if (ctx.cameraDistance > WIDE_VIEW_DISTANCE) return null;
  if (p === 1 && !(ctx.parentRadiusPx > MOON_PARENT_PX)) return null;
  return p;
}
