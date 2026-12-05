import type { GalileanMoon, HelioBody } from './ephemeris';

export type BodyKind = 'star' | 'planet' | 'dwarf' | 'moon' | 'minor' | 'comet';

export type BodySource =
  | { kind: 'helio'; body: HelioBody }
  | { kind: 'galilean'; moon: GalileanMoon }
  | { kind: 'circular'; key: string; periodDays: number }
  | { kind: 'kepler'; key: string };

export interface BodyInfo {
  id: string;
  name: string;
  kind: BodyKind;
  parent: string | null;
  source: BodySource;
  radiusKm: number;
  /** Sidereal orbital period in days (around the parent); null for the Sun. */
  orbitalPeriodDays: number | null;
  /** Sidereal rotation in hours; negative is retrograde; null if unknown or not shown. */
  rotationHours: number | null;
  discovered: { by: string; year: number } | null;   // null: known since antiquity
  tint: string;
  /** Comets only: shown within this many years of their elements' epoch. */
  windowYears?: number;
  description: string;
  copyStatus: 'draft, awaiting review';
}

const DRAFT = 'draft, awaiting review' as const;

export const BODIES: readonly BodyInfo[] = [
  { id: 'sun', name: 'The Sun', kind: 'star', parent: null, source: { kind: 'helio', body: 'Sun' }, radiusKm: 695700, orbitalPeriodDays: null, rotationHours: 609.12, discovered: null, tint: '#d9a441', copyStatus: DRAFT,
    description: 'The great luminary about which all the planets turn, a globe of fire some hundred and nine times the breadth of the Earth.' },
  { id: 'mercury', name: 'Mercury', kind: 'planet', parent: 'sun', source: { kind: 'helio', body: 'Mercury' }, radiusKm: 2439.7, orbitalPeriodDays: 87.969, rotationHours: 1407.6, discovered: null, tint: '#9c8f84', copyStatus: DRAFT,
    description: 'The swift messenger, nearest the Sun, seldom glimpsed but in the twilight, and completing his year in eighty-eight days.' },
  { id: 'venus', name: 'Venus', kind: 'planet', parent: 'sun', source: { kind: 'helio', body: 'Venus' }, radiusKm: 6051.8, orbitalPeriodDays: 224.701, rotationHours: -5832.5, discovered: null, tint: '#e3c98f', copyStatus: DRAFT,
    description: 'The Morning and the Evening Star, wrapped in perpetual cloud, whose transits across the Sun gave astronomers the measure of the heavens.' },
  { id: 'earth', name: 'The Earth', kind: 'planet', parent: 'sun', source: { kind: 'helio', body: 'Earth' }, radiusKm: 6371.0, orbitalPeriodDays: 365.256, rotationHours: 23.9345, discovered: null, tint: '#6f9bbf', copyStatus: DRAFT,
    description: 'Our own abode, the third planet from the Sun, attended by a single Moon and inclined upon its axis to give us the seasons.' },
  { id: 'mars', name: 'Mars', kind: 'planet', parent: 'sun', source: { kind: 'helio', body: 'Mars' }, radiusKm: 3389.5, orbitalPeriodDays: 686.98, rotationHours: 24.6229, discovered: null, tint: '#c2603a', copyStatus: DRAFT,
    description: 'The ruddy planet, whose polar snows wax and wane with its seasons, and upon which some observers fancy they see canals.' },
  { id: 'jupiter', name: 'Jupiter', kind: 'planet', parent: 'sun', source: { kind: 'helio', body: 'Jupiter' }, radiusKm: 69911, orbitalPeriodDays: 4332.59, rotationHours: 9.925, discovered: null, tint: '#c9935a', copyStatus: DRAFT,
    description: 'The giant of the system, belted with clouds and spinning in under ten hours, with four great moons first seen by Galileo.' },
  { id: 'saturn', name: 'Saturn', kind: 'planet', parent: 'sun', source: { kind: 'helio', body: 'Saturn' }, radiusKm: 58232, orbitalPeriodDays: 10759.22, rotationHours: 10.656, discovered: null, tint: '#d8bb7a', copyStatus: DRAFT,
    description: 'The ringed planet, outermost known to the ancients, girdled by a broad thin ring which Huygens first rightly described.' },
  { id: 'uranus', name: 'Uranus', kind: 'planet', parent: 'sun', source: { kind: 'helio', body: 'Uranus' }, radiusKm: 25362, orbitalPeriodDays: 30685.4, rotationHours: -17.24, discovered: { by: 'William Herschel', year: 1781 }, tint: '#8fc3c4', copyStatus: DRAFT,
    description: "Herschel's planet, found with his own telescope at Bath, the first world discovered since antiquity, rolling upon its side." },
  { id: 'neptune', name: 'Neptune', kind: 'planet', parent: 'sun', source: { kind: 'helio', body: 'Neptune' }, radiusKm: 24622, orbitalPeriodDays: 60189, rotationHours: 16.11, discovered: { by: 'Johann Galle, from the calculations of Le Verrier', year: 1846 }, tint: '#5d7fc0', copyStatus: DRAFT,
    description: 'A planet found by the pen before the telescope: its place was foretold from the wanderings of Uranus, and there it was.' },
  { id: 'pluto', name: 'Pluto', kind: 'dwarf', parent: 'sun', source: { kind: 'helio', body: 'Pluto' }, radiusKm: 1188.3, orbitalPeriodDays: 90560, rotationHours: -153.29, discovered: { by: 'Clyde Tombaugh', year: 1930 }, tint: '#c4a58a', copyStatus: DRAFT,
    description: 'A small and distant world unknown to the Victorians, found at Flagstaff in 1930 on a long and tilted path beyond Neptune.' },
  { id: 'moon', name: 'The Moon', kind: 'moon', parent: 'earth', source: { kind: 'helio', body: 'Moon' }, radiusKm: 1737.4, orbitalPeriodDays: 27.3217, rotationHours: 655.72, discovered: null, tint: '#a39e93', copyStatus: DRAFT,
    description: "The Earth's constant companion, ever turning the same face towards us, and governor of the tides." },
  { id: 'phobos', name: 'Phobos', kind: 'moon', parent: 'mars', source: { kind: 'circular', key: 'phobos', periodDays: 0.31891 }, radiusKm: 11.08, orbitalPeriodDays: 0.31891, rotationHours: null, discovered: { by: 'Asaph Hall', year: 1877 }, tint: '#8a8178', copyStatus: DRAFT,
    description: 'The nearer moon of Mars, which rises in the west and crosses the Martian sky twice in a single day.' },
  { id: 'deimos', name: 'Deimos', kind: 'moon', parent: 'mars', source: { kind: 'circular', key: 'deimos', periodDays: 1.26244 }, radiusKm: 6.2, orbitalPeriodDays: 1.26244, rotationHours: null, discovered: { by: 'Asaph Hall', year: 1877 }, tint: '#968c80', copyStatus: DRAFT,
    description: 'The lesser and farther moon of Mars, found by Hall at Washington in the same August as its brother.' },
  { id: 'io', name: 'Io', kind: 'moon', parent: 'jupiter', source: { kind: 'galilean', moon: 'io' }, radiusKm: 1821.6, orbitalPeriodDays: 1.769, rotationHours: null, discovered: { by: 'Galileo Galilei', year: 1610 }, tint: '#d6c26a', copyStatus: DRAFT,
    description: "The innermost of Galileo's four, whose eclipses behind Jupiter allowed Rømer to measure the speed of light." },
  { id: 'europa', name: 'Europa', kind: 'moon', parent: 'jupiter', source: { kind: 'galilean', moon: 'europa' }, radiusKm: 1560.8, orbitalPeriodDays: 3.551, rotationHours: null, discovered: { by: 'Galileo Galilei', year: 1610 }, tint: '#c9bba4', copyStatus: DRAFT,
    description: 'The second of the Medicean stars, the smallest of the four, bright and pale.' },
  { id: 'ganymede', name: 'Ganymede', kind: 'moon', parent: 'jupiter', source: { kind: 'galilean', moon: 'ganymede' }, radiusKm: 2634.1, orbitalPeriodDays: 7.155, rotationHours: null, discovered: { by: 'Galileo Galilei', year: 1610 }, tint: '#a89c8a', copyStatus: DRAFT,
    description: 'The greatest moon in the system, larger even than the planet Mercury.' },
  { id: 'callisto', name: 'Callisto', kind: 'moon', parent: 'jupiter', source: { kind: 'galilean', moon: 'callisto' }, radiusKm: 2410.3, orbitalPeriodDays: 16.689, rotationHours: null, discovered: { by: 'Galileo Galilei', year: 1610 }, tint: '#7d7266', copyStatus: DRAFT,
    description: 'The outermost and darkest of the four, keeping a stately sixteen-day round about its master.' },
  { id: 'rhea', name: 'Rhea', kind: 'moon', parent: 'saturn', source: { kind: 'circular', key: 'rhea', periodDays: 4.518 }, radiusKm: 763.8, orbitalPeriodDays: 4.518, rotationHours: null, discovered: { by: 'Giovanni Cassini', year: 1672 }, tint: '#b8b2a8', copyStatus: DRAFT,
    description: "One of the moons found by Cassini at Paris, the second greatest of Saturn's family." },
  { id: 'titan', name: 'Titan', kind: 'moon', parent: 'saturn', source: { kind: 'circular', key: 'titan', periodDays: 15.945 }, radiusKm: 2574.7, orbitalPeriodDays: 15.945, rotationHours: null, discovered: { by: 'Christiaan Huygens', year: 1655 }, tint: '#d1a35a', copyStatus: DRAFT,
    description: "Saturn's great moon, discovered by Huygens in the same years he divined the nature of the ring." },
  { id: 'iapetus', name: 'Iapetus', kind: 'moon', parent: 'saturn', source: { kind: 'circular', key: 'iapetus', periodDays: 79.3215 }, radiusKm: 734.5, orbitalPeriodDays: 79.3215, rotationHours: null, discovered: { by: 'Giovanni Cassini', year: 1671 }, tint: '#9a8e7e', copyStatus: DRAFT,
    description: 'A curious moon, bright on one side and dark upon the other, so that Cassini could see it only half its circuit.' },
  { id: 'titania', name: 'Titania', kind: 'moon', parent: 'uranus', source: { kind: 'circular', key: 'titania', periodDays: 8.706 }, radiusKm: 788.9, orbitalPeriodDays: 8.706, rotationHours: null, discovered: { by: 'William Herschel', year: 1787 }, tint: '#a8a49c', copyStatus: DRAFT,
    description: "The larger of Herschel's two moons of Uranus, named for the fairy queen of Shakespeare's Dream." },
  { id: 'oberon', name: 'Oberon', kind: 'moon', parent: 'uranus', source: { kind: 'circular', key: 'oberon', periodDays: 13.463 }, radiusKm: 761.4, orbitalPeriodDays: 13.463, rotationHours: null, discovered: { by: 'William Herschel', year: 1787 }, tint: '#9c9488', copyStatus: DRAFT,
    description: 'The outer of the two moons Herschel found, named for the fairy king, consort of Titania.' },
  { id: 'triton', name: 'Triton', kind: 'moon', parent: 'neptune', source: { kind: 'circular', key: 'triton', periodDays: 5.877 }, radiusKm: 1353.4, orbitalPeriodDays: 5.877, rotationHours: null, discovered: { by: 'William Lassell', year: 1846 }, tint: '#c7b9b0', copyStatus: DRAFT,
    description: 'Found by the brewer Lassell but seventeen days after Neptune itself, and circling its planet the wrong way about.' },
  { id: 'charon', name: 'Charon', kind: 'moon', parent: 'pluto', source: { kind: 'circular', key: 'charon', periodDays: 6.387 }, radiusKm: 606, orbitalPeriodDays: 6.387, rotationHours: null, discovered: { by: 'James Christy', year: 1978 }, tint: '#a39b93', copyStatus: DRAFT,
    description: "Pluto's companion, so large that the two turn about a point between them, like a pair of waltzers." },
  { id: 'ceres', name: 'Ceres', kind: 'minor', parent: 'sun', source: { kind: 'kepler', key: 'ceres' }, radiusKm: 469.7, orbitalPeriodDays: 1680, rotationHours: 9.07, discovered: { by: 'Giuseppe Piazzi', year: 1801 }, tint: '#9d968c', copyStatus: DRAFT,
    description: 'Found by Piazzi at Palermo on the first night of the century, and long counted among the planets.' },
  { id: 'pallas', name: 'Pallas', kind: 'minor', parent: 'sun', source: { kind: 'kepler', key: 'pallas' }, radiusKm: 256, orbitalPeriodDays: 1686, rotationHours: 7.81, discovered: { by: 'Heinrich Olbers', year: 1802 }, tint: '#a09a92', copyStatus: DRAFT,
    description: 'The second of the small planets, found by the physician Olbers of Bremen on a steeply tilted path.' },
  { id: 'juno', name: 'Juno', kind: 'minor', parent: 'sun', source: { kind: 'kepler', key: 'juno' }, radiusKm: 127, orbitalPeriodDays: 1594, rotationHours: 7.21, discovered: { by: 'Karl Harding', year: 1804 }, tint: '#a39886', copyStatus: DRAFT,
    description: 'The third small planet, discovered by Harding at Lilienthal while charting the stars about the path of Ceres.' },
  { id: 'vesta', name: 'Vesta', kind: 'minor', parent: 'sun', source: { kind: 'kepler', key: 'vesta' }, radiusKm: 262.7, orbitalPeriodDays: 1325, rotationHours: 5.342, discovered: { by: 'Heinrich Olbers', year: 1807 }, tint: '#b0a898', copyStatus: DRAFT,
    description: 'The brightest of the small planets, at times visible to the unaided eye, the fourth to be found.' },
  { id: 'halley', name: "Halley's Comet", kind: 'comet', parent: 'sun', source: { kind: 'kepler', key: 'halley' }, radiusKm: 5.5, orbitalPeriodDays: 27510, rotationHours: null, discovered: { by: 'Edmond Halley, who foretold its return', year: 1705 }, tint: '#b9c4c9', windowYears: 250, copyStatus: DRAFT,
    description: 'The comet whose return Halley foretold for 1758, proving that comets too obey the law of gravitation.' },
  { id: 'encke', name: "Encke's Comet", kind: 'comet', parent: 'sun', source: { kind: 'kepler', key: 'encke' }, radiusKm: 2.4, orbitalPeriodDays: 1204, rotationHours: null, discovered: { by: 'Pierre Méchain', year: 1786 }, tint: '#b2bec2', windowYears: 60, copyStatus: DRAFT,
    description: 'A faint comet of the shortest known period, returning every three years and four months, whose orbit Encke computed.' },
  { id: 'haleBopp', name: 'Comet Hale–Bopp', kind: 'comet', parent: 'sun', source: { kind: 'kepler', key: 'haleBopp' }, radiusKm: 30, orbitalPeriodDays: 920000, rotationHours: null, discovered: { by: 'Alan Hale and Thomas Bopp', year: 1995 }, tint: '#c2cbd0', windowYears: 300, copyStatus: DRAFT,
    description: 'A great comet of modern times, plain to the naked eye for eighteen months, on a path some two and a half thousand years long.' },
  { id: 'swiftTuttle', name: 'Comet Swift–Tuttle', kind: 'comet', parent: 'sun', source: { kind: 'kepler', key: 'swiftTuttle' }, radiusKm: 13, orbitalPeriodDays: 48600, rotationHours: null, discovered: { by: 'Lewis Swift and Horace Tuttle', year: 1862 }, tint: '#b6c1c6', windowYears: 200, copyStatus: DRAFT,
    description: 'The parent of the Perseid meteors, whose dust the Earth meets each August.' },
  { id: 'tempelTuttle', name: 'Comet Tempel–Tuttle', kind: 'comet', parent: 'sun', source: { kind: 'kepler', key: 'tempelTuttle' }, radiusKm: 1.8, orbitalPeriodDays: 12130, rotationHours: null, discovered: { by: 'Wilhelm Tempel', year: 1865 }, tint: '#b4bfc4', windowYears: 100, copyStatus: DRAFT,
    description: 'The parent of the November Leonids, whose great storm of 1833 set America looking upward.' },
];

const BY_ID = new Map(BODIES.map((b) => [b.id, b]));

export function bodyById(id: string): BodyInfo | undefined {
  return BY_ID.get(id);
}
