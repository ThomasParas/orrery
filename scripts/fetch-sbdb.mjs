// One-off: fetch osculating orbital elements from the JPL Small-Body Database.
// Usage: node scripts/fetch-sbdb.mjs
// full-prec=1: without it the API rounds every element to three significant figures.
import { writeFileSync } from 'node:fs';

const API = 'https://ssd-api.jpl.nasa.gov/sbdb.api';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const OBJECTS = {
  ceres: '1', pallas: '2', juno: '3', vesta: '4',
  halley: '1P', encke: '2P', haleBopp: 'C/1995 O1', swiftTuttle: '109P', tempelTuttle: '55P',
};

const out = { source: 'JPL Small-Body Database API, osculating heliocentric ecliptic-J2000 elements (angles in degrees, q in AU, tp as JD TDB)', fetched: new Date().toISOString(), bodies: {}, failures: [] };
for (const [id, sstr] of Object.entries(OBJECTS)) {
  try {
    await sleep(1000);
    const response = await fetch(`${API}?${new URLSearchParams({ sstr, 'full-prec': '1' })}`);
    const body = await response.json();
    if (!body.orbit) throw new Error(JSON.stringify(body).slice(0, 300));
    const el = Object.fromEntries(body.orbit.elements.map((e) => [e.name, Number(e.value)]));
    const elements = { epochJd: Number(body.orbit.epoch), e: el.e, q: el.q, i: el.i, node: el.om, peri: el.w, tpJd: el.tp };
    if (!Object.values(elements).every(Number.isFinite)) throw new Error(`Missing element: ${JSON.stringify(el)}`);
    out.bodies[id] = { fullname: body.object.fullname, ...elements };
    console.log('ok', id, body.object.fullname);
  } catch (error) {
    out.failures.push({ id, error: String(error.message ?? error).slice(0, 300) });
    console.warn('FAILED', id);
  }
}
writeFileSync('data/sbdb.json', JSON.stringify(out, null, 2) + '\n');
