# Data sources

| File | Source | Licence / terms | Fetched by |
|---|---|---|---|
| `data/horizons-fixtures.json` | JPL Horizons API (https://ssd.jpl.nasa.gov/horizons/), DE441, heliocentric ecliptic J2000 | NASA/JPL public data | `scripts/fetch-horizons.mjs` |
| `data/moon-states.json` | JPL Horizons API, planet-centred states at J2000 | NASA/JPL public data | `scripts/fetch-horizons.mjs` |
| `data/sbdb.json` | JPL Small-Body Database API (https://ssd-api.jpl.nasa.gov/doc/sbdb.html) | NASA/JPL public data | `scripts/fetch-sbdb.mjs` |
| planet and Moon positions (runtime) | Astronomy Engine 2.1.19 (VSOP87, NOVAS) | MIT | npm |
| body radii, periods, discovery facts in `src/sim/bodies.ts` | NASA Planetary Fact Sheets (https://nssdc.gsfc.nasa.gov/planetary/factsheet/), JPL SSD physical parameters (https://ssd.jpl.nasa.gov/) | NASA/JPL public data | hand-entered |
| `data/sky/bsc5.dat`, `data/sky/bsc5.readme` | Yale Bright Star Catalogue, 5th Revised Ed. (Hoffleit & Warren, CDS V/50), http://tdc-www.harvard.edu/catalogs/bsc5.dat.gz (decompressed) and http://tdc-www.harvard.edu/catalogs/bsc5.readme | Public astronomical catalogue (Harvard-Smithsonian CfA TDC); no licence stated | downloaded 2026-12-05 |
| `data/sky/iau-csn.txt` | IAU Catalog of Star Names, IAU WGSN (maintained by E. Mamajek), https://www.pas.rochester.edu/~emamajek/WGSN/IAU-CSN.txt; official version https://www.iau.org/public/themes/naming_stars/ | Creative Commons Attribution (per file header) | downloaded 2026-12-05 |
| `data/sky/constellations.lines.json`, `data/sky/constellations.json`, `data/sky/d3-celestial-LICENSE` | d3-celestial, © 2015 Olaf Frohn, https://github.com/ofrohn/d3-celestial (`data/` and `LICENSE` on `master`) | BSD-3-Clause | downloaded 2026-12-05 |
| `public/data/stars.json`, `public/data/constellations.json` | derived from the four `data/sky/` sources above (BSC5 to V 6.5, IAU names, d3-celestial lines, rotated to ecliptic J2000) | as their sources | `npm run build:sky` (`scripts/build-sky.ts`) |
| `data/textures/2k_*.jpg`, `2k_saturn_ring_alpha.png` (12 files) | Solar System Scope 2K textures, https://www.solarsystemscope.com/textures/download/<file> | CC BY 4.0. Attribution: "Textures: Solar System Scope (solarsystemscope.com), CC BY 4.0." | downloaded 2026-12-05 |
| `public/textures/*.jpg`, `public/textures/saturn-ring.png` | derived from `data/textures/` (1024 px wide, JPEG quality 80; ring kept as PNG for its alpha) | CC BY 4.0, Solar System Scope (as above) | `scripts/build-textures.sh` |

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
