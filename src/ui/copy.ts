export const COPY_STATUS = 'draft, awaiting review';

export const GROUP_NAMES = {
  sun: 'The Sun',
  planets: 'The Planets',
  dwarfs: 'Dwarf Planets',
  moons: 'Moons',
  minor: 'The Minor Planets',
  comets: 'Comets',
} as const;

export type GroupName = (typeof GROUP_NAMES)[keyof typeof GROUP_NAMES];
