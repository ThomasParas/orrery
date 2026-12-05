import type { BodyInfo } from '../sim/bodies';
import { GROUP_NAMES, type GroupName } from './copy';
import { groupOf } from './format';

export interface CatalogueSection {
  title: GroupName;
  bodies: BodyInfo[];
}

/** Every body under its group heading, groups in their fixed order, bodies in BODIES order. */
export function catalogueSections(bodies: readonly BodyInfo[]): CatalogueSection[] {
  return Object.values(GROUP_NAMES)
    .map((title) => ({ title, bodies: bodies.filter((b) => groupOf(b) === title) }))
    .filter((s) => s.bodies.length > 0);
}

/** "Not shown before September 1992: …" → "not shown before September 1992" (spec §8). */
export function windowNote(hiddenReason: string | null): string | null {
  if (!hiddenReason) return null;
  const head = hiddenReason.split(':')[0];
  return head.charAt(0).toLowerCase() + head.slice(1);
}
