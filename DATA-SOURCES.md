# Data sources

| File | Source | Licence / terms | Fetched by |
|---|---|---|---|
| `data/horizons-fixtures.json` | JPL Horizons API (https://ssd.jpl.nasa.gov/horizons/), DE441, heliocentric ecliptic J2000 | NASA/JPL public data | `scripts/fetch-horizons.mjs` |
| `data/moon-states.json` | JPL Horizons API, planet-centred states at J2000 | NASA/JPL public data | `scripts/fetch-horizons.mjs` |
| `data/sbdb.json` | JPL Small-Body Database API (https://ssd-api.jpl.nasa.gov/doc/sbdb.html) | NASA/JPL public data | `scripts/fetch-sbdb.mjs` |
| planet and Moon positions (runtime) | Astronomy Engine 2.1.19 (VSOP87, NOVAS) | MIT | npm |
| body radii, periods, discovery facts in `src/sim/bodies.ts` | NASA Planetary Fact Sheets (https://nssdc.gsfc.nasa.gov/planetary/factsheet/), JPL SSD physical parameters (https://ssd.jpl.nasa.gov/) | NASA/JPL public data | hand-entered |

## Fetch notes

- Fetched on 2026-12-05 (`fetched` timestamps in each JSON file: Horizons fixtures
  11:28 UTC, moon states 11:30 UTC, SBDB 11:30 UTC).
- **Planet barycentres for far epochs.** Horizons serves the planet centres
  (`499`, `599`, `699`, `799`, `899`, `999`) only inside their satellite ephemerides
  (roughly 1600–2600; Saturn 1750–2250, Neptune and Pluto 1800–2200). For Mars, Jupiter,
  Saturn, Uranus, Neptune and Pluto, any epoch outside that span uses the system
  barycentre (`4`…`9`) instead. Those samples carry a `target` field saying so. The
  centre–barycentre offset is under 1e-4 AU for every planet (Pluto–Charon: about
  1.4e-5 AU), far below the test bounds.
- **Vesta has no fixtures at 3000 BC, AD 1000 and AD 3000.** Its Horizons small-body
  integration covers only 1599-12-11 to 2501-01-01. These three remain in
  `failures`; no test uses them.
- **SBDB full precision.** `scripts/fetch-sbdb.mjs` passes `full-prec=1`; without it
  the API rounds every element to three significant figures.
