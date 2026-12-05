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

// ---- Menu, layers, catalogue, help, About ----------------------------------------------

export const MENU = {
  label: 'Instrument controls',
  layers: 'Layers',
  catalogue: 'Catalogue',
  help: 'Help',
  fullscreen: 'Fullscreen',
  leaveFullscreen: 'Leave fullscreen',
  home: 'Whole instrument',
  close: 'Close',
} as const;

export const LAYER_LABELS = {
  orbits: 'Orbits',
  labels: 'Names of the bodies',
  constellations: 'Constellation figures',
  comets: 'Comets',
  belt: 'The asteroid belt',
} as const;

export const CATALOGUE = {
  title: 'Catalogue of the Bodies',
  hint: 'Choose one to fly to it.',
} as const;

export const HELP = {
  title: 'How to work the instrument',
  items: [
    'Drag to turn the instrument about its centre; scroll, or pinch, to come nearer or draw back.',
    'Click a planet, moon or comet to fly to it and follow it on its course. Click a star, or the figure of a constellation, to turn towards it.',
    'Click the date to set the instrument to any day between 3000 BC and AD 3000: write "14 Oct 1066", "1066-10-14", "October 14, 1066", "14/10/1066" or "44 BC".',
  ],
  keysTitle: 'Keys',
  keys: [
    ['Space', 'pause, or set going again'],
    ['[ and ]', 'slower and faster, backwards and forwards'],
    ['N', 'the present moment'],
    ['H or Esc', 'the whole instrument'],
    ['Arrows', 'turn the instrument'],
    ['C', 'the catalogue'],
    ['T', 'day or night plate'],
    ['?', 'this help'],
  ],
  about: 'About this instrument',
} as const;

export const ABOUT = {
  title: 'About this instrument',
  intro: 'A working orrery after the manner of the old engraved plates, showing the heavens as they stand at any moment between 3000 BC and AD 3000. The planets are placed by modern reckoning; their sizes and distances are drawn to a compressed scale so that all may be seen at once.',
  creditsTitle: 'With thanks to',
  credits: [
    { text: 'Planet and moon maps from Solar System Scope', href: 'https://www.solarsystemscope.com/textures/', licence: 'CC BY 4.0', licenceHref: 'https://creativecommons.org/licenses/by/4.0/' },
    { text: 'Positions of the Sun, Moon and planets from Astronomy Engine, by Don Cross', href: 'https://github.com/cosinekitty/astronomy', licence: 'MIT', licenceHref: 'https://github.com/cosinekitty/astronomy/blob/master/LICENSE' },
    { text: 'The stars from the Yale Bright Star Catalogue, fifth edition', href: 'http://tdc-www.harvard.edu/catalogs/bsc5.html', licence: null, licenceHref: null },
    { text: 'The names of the stars from the IAU Working Group on Star Names', href: 'https://www.iau.org/public/themes/naming_stars/', licence: null, licenceHref: null },
    { text: 'The figures of the constellations from d3-celestial, by Olaf Frohn', href: 'https://github.com/ofrohn/d3-celestial', licence: 'BSD-3-Clause', licenceHref: 'https://github.com/ofrohn/d3-celestial/blob/master/LICENSE' },
    { text: 'Orbits of the minor planets and comets from the JPL Small-Body Database', href: 'https://ssd.jpl.nasa.gov/', licence: null, licenceHref: null },
  ],
  back: 'Return to thomasparas.com',
  backHref: 'https://thomasparas.com/',
} as const;

// ---- Title cartouche, notes and error plates (Plan 4, Task 6) ----------------------------

export const CARTOUCHE = {
  title: 'An Orrery',
  sub: 'or a View of the Heavens',
  home: 'Engraved for thomasparas.com',
  homeHref: 'https://thomasparas.com/',
} as const;

export const PLATES = {
  noWebgl: 'This orrery needs a browser that can draw WebGL 2. Try a recent Chrome, Firefox, Safari or Edge.',
  starsFailed: 'The star charts could not be fetched; the planets are unaffected.',
  contextLost: 'The engraving was interrupted; restoring…',
  phone: 'This orrery is best seen on a larger screen.',
  dismiss: 'Dismiss',
  noteLabel: 'Notice',
} as const;
