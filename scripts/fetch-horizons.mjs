// One-off: fetch JPL Horizons heliocentric ecliptic-J2000 vectors (fixtures for tests)
// and planet-centred moon state vectors at J2000 (seeds for circular moon orbits).
// Usage: node scripts/fetch-horizons.mjs
import { writeFileSync } from 'node:fs';

const API = 'https://ssd.jpl.nasa.gov/api/horizons.api';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** TDB Julian dates for the fixtures (3000 BC … AD 3000; see calendar.test.ts). */
const EPOCHS = { '3000 BC': 625673.5, 'AD 1000': 2086307.5, 'AD 1600': 2305447.5, 'J2000': 2451545.0, '2026-12-05': 2461379.5, 'AD 3000': 2816787.5 };
const PLANETS = { Mercury: '199', Venus: '299', Earth: '399', Mars: '499', Jupiter: '599', Saturn: '699', Uranus: '799', Neptune: '899', Pluto: '999', Moon: '301' };
const BARYCENTERS = { Mars: '4', Jupiter: '5', Saturn: '6', Uranus: '7', Neptune: '8', Pluto: '9' };
const ASTEROIDS = { vesta: '4;' };
const MOONS = {
  phobos: ['401', '499'], deimos: ['402', '499'],
  rhea: ['605', '699'], titan: ['606', '699'], iapetus: ['608', '699'],
  titania: ['703', '799'], oberon: ['704', '799'],
  triton: ['801', '899'], charon: ['901', '999'],
};

async function vector(command, center, jd) {
  const params = new URLSearchParams({
    format: 'json', COMMAND: `'${command}'`, OBJ_DATA: "'NO'", MAKE_EPHEM: "'YES'",
    EPHEM_TYPE: "'VECTORS'", CENTER: `'500@${center}'`, REF_PLANE: "'ECLIPTIC'",
    REF_SYSTEM: "'ICRF'", VEC_TABLE: "'2'", OUT_UNITS: "'AU-D'", CSV_FORMAT: "'YES'",
    TLIST: `'${jd}'`,
  });
  await sleep(1000);
  const response = await fetch(`${API}?${params}`);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const body = await response.json();
  const text = String(body.result ?? '');
  const start = text.indexOf('$$SOE');
  const end = text.indexOf('$$EOE');
  if (start < 0 || end < 0) throw new Error(text.slice(0, 400));
  const fields = text.slice(start + 5, end).trim().split(',').map((s) => s.trim());
  const [x, y, z, vx, vy, vz] = fields.slice(2, 8).map(Number);
  if (![x, y, z, vx, vy, vz].every(Number.isFinite)) throw new Error(`Unparsed: ${fields.join('|')}`);
  return { jdTdb: jd, x, y, z, vx, vy, vz };
}

const fixtures = { source: 'JPL Horizons API (DE441), heliocentric, ecliptic J2000, AU and AU/day, TDB', fetched: new Date().toISOString(), bodies: {}, failures: [] };
for (const [name, command] of Object.entries({ ...PLANETS, ...ASTEROIDS })) {
  fixtures.bodies[name] = [];
  for (const [label, jd] of Object.entries(EPOCHS)) {
    try {
      fixtures.bodies[name].push({ label, ...(await vector(command, '10', jd)) });
      console.log('ok', name, label);
    } catch (error) {
      // Planet centres (x99) are limited by their satellite ephemerides (roughly 1600-2600).
      // The system barycentre (x) covers the whole DE441 span and differs from the centre by
      // well under 1e-4 AU, far below the test bounds.
      const barycenter = BARYCENTERS[name];
      try {
        if (!barycenter) throw error;
        fixtures.bodies[name].push({ label, target: `${barycenter} (system barycentre)`, ...(await vector(barycenter, '10', jd)) });
        console.log('ok', name, label, 'barycentre');
      } catch (error2) {
        fixtures.failures.push({ name, label, error: String(error2.message ?? error2).slice(0, 300) });
        console.warn('FAILED', name, label);
      }
    }
  }
}
writeFileSync('data/horizons-fixtures.json', JSON.stringify(fixtures, null, 2) + '\n');

const moons = { source: 'JPL Horizons API, planet-centred state at J2000 (JD 2451545.0 TDB), ecliptic J2000, AU and AU/day', fetched: new Date().toISOString(), moons: {}, failures: [] };
for (const [name, [command, center]] of Object.entries(MOONS)) {
  try {
    moons.moons[name] = await vector(command, center, 2451545.0);
    console.log('ok', name);
  } catch (error) {
    moons.failures.push({ name, error: String(error.message ?? error).slice(0, 300) });
    console.warn('FAILED', name);
  }
}
writeFileSync('data/moon-states.json', JSON.stringify(moons, null, 2) + '\n');
