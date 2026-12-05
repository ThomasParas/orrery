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

// ---- Time regulator -----------------------------------------------------------------

export const CLAMP_MESSAGE = "The orrery runs from 3000 BC to AD 3000; showing the nearest date it can.";
export const STOPPED_SUFFIX = ", stopped at the edge of the orrery's range";
export const REGULATOR = {
  label: 'Time regulator',
  dateHint: 'Click to type a date',
  inputLabel: 'Type a date, then press Enter',
  now: 'Now',
  nowLabel: 'Return to the present moment',
  speedsLabel: 'Speed of the clockwork',
  pause: 'Pause',
} as const;

// ---- Info card -------------------------------------------------------------------------

export const CARD = {
  label: 'About the selected object',
  fromSun: 'From the Sun',
  fromEarth: 'From the Earth',
  year: 'Year',
  moonYear: 'Goes round its planet in',
  day: 'Day',
  backwards: ', turning backwards',
  liesIn: (name: string) => `Seen from Earth, it lies in ${name}`,
  follow: 'Follow',
  release: 'Release',
  close: 'Close',
  starGroup: 'A fixed star',
  starNote: 'So distant that its place among its fellows has not sensibly changed since the days of Hipparchus.',
  magnitude: 'Magnitude',
  inConstellation: 'In the constellation',
  inFront: 'In front of it from Earth',
  nothingInFront: 'No planet stands before it tonight.',
  constellationGroup: 'A constellation',
  constellationNote: 'One of the figures into which astronomers divide the heavens; the planets wander only through those that lie along the zodiac.',
  within: 'Within it now',
  nothingWithin: 'No planet lies within it now.',
} as const;
