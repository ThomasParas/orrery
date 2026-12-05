import type { BodyInfo } from '../sim/bodies';
import { GROUP_NAMES, type GroupName } from './copy';

const MILES_PER_AU = 92_955_807.3;

function withCommas(n: number): string {
  return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function formatAu(au: number): string {
  if (au < 0.01) return au.toPrecision(3);
  if (au < 1) return au.toFixed(3);
  return au.toFixed(2);
}

export function formatDistance(au: number): string {
  const miles = au * MILES_PER_AU;
  const label = `(${formatAu(au)} AU)`;
  if (au < 0.01) {
    // Four significant figures: 238,855 becomes 238,900.
    const magnitude = 10 ** Math.max(0, Math.floor(Math.log10(miles)) - 3);
    return `${withCommas(Math.round(miles / magnitude) * magnitude)} miles ${label}`;
  }
  if (miles >= 1e9) return `${(miles / 1e9).toFixed(2)} billion miles ${label}`;
  return `${(miles / 1e6).toFixed(1)} million miles ${label}`;
}

export function formatPeriod(days: number): string {
  if (days < 2) return `${(days * 24).toFixed(1)} hours`;
  if (days < 400) return `${days.toFixed(2)} days`;
  return `${(days / 365.25).toFixed(2)} years`;
}

export function discoveryLine(info: BodyInfo): string {
  if (!info.discovered) return 'Known since antiquity';
  return `Discovered by ${info.discovered.by}, ${info.discovered.year}`;
}

export function groupOf(info: BodyInfo): GroupName {
  switch (info.kind) {
    case 'star': return GROUP_NAMES.sun;
    case 'planet': return GROUP_NAMES.planets;
    case 'dwarf': return GROUP_NAMES.dwarfs;
    case 'moon': return GROUP_NAMES.moons;
    case 'minor': return GROUP_NAMES.minor;
    case 'comet': return GROUP_NAMES.comets;
  }
}
