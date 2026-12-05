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
