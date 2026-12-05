// Sky catalogue parsing: Yale Bright Star Catalogue (BSC5), IAU star names and
// d3-celestial constellation lines, all converted to unit vectors in the J2000
// ecliptic frame. Pure: no node: imports, so the browser can share the types.
// Only erasable TypeScript here: scripts/build-sky.ts runs it under Node's type stripping.

export type Vec3Tuple = [number, number, number];

/** One parsed BSC5 record. RA and Dec in degrees, J2000. */
export interface BscStar {
  hr: number;
  ra: number;
  dec: number;
  vmag: number;
}

/** A star kept for the sky dome. */
export interface Star {
  hr: number;
  vmag: number;
  xyz: Vec3Tuple;
  name?: string;
}

/** Row in stars.json: [x, y, z, mag, hr]. */
export type PackedStar = [number, number, number, number, number];

export interface PackedStars {
  v: 1;
  stars: PackedStar[];
  names: Record<number, string>;
}

export interface Constellation {
  id: string;
  name: string;
  lines: Vec3Tuple[][];
}

/** The parts of d3-celestial's constellations.lines.json we read. */
export interface D3Lines {
  features: { id: string; geometry: { coordinates: [number, number][][] } }[];
}

/** The parts of d3-celestial's constellations.json we read. */
export interface D3Names {
  features: { id: string; properties: { name: string } }[];
}

/** J2000 mean obliquity of the ecliptic. */
const EPS = (23.4392911 * Math.PI) / 180;

export function equatorialToEcliptic(raDeg: number, decDeg: number): Vec3Tuple {
  const ra = (raDeg * Math.PI) / 180;
  const dec = (decDeg * Math.PI) / 180;
  const x = Math.cos(dec) * Math.cos(ra);
  const y = Math.cos(dec) * Math.sin(ra);
  const z = Math.sin(dec);
  // Rotate about +x by +ε: equatorial → ecliptic.
  return [x, y * Math.cos(EPS) + z * Math.sin(EPS), -y * Math.sin(EPS) + z * Math.cos(EPS)];
}

const round = (v: number, places: number): number => {
  const f = 10 ** places;
  const r = Math.round(v * f) / f;
  return r === 0 ? 0 : r; // no -0
};

/** 1-based inclusive byte columns, as the BSC5 readme gives them. */
const col = (line: string, from: number, to: number): string => line.slice(from - 1, to);

/**
 * Parse one line of bsc5.dat (byte columns from bsc5.readme). Returns null for
 * records with no J2000 position or no V magnitude (the non-stellar entries).
 */
export function parseBscLine(line: string): BscStar | null {
  const hr = Number(col(line, 1, 4));
  const raH = col(line, 76, 77).trim();
  const vText = col(line, 103, 107).trim();
  if (!Number.isInteger(hr) || hr <= 0 || raH === '' || vText === '') return null;
  const ra = (Number(raH) + Number(col(line, 78, 79)) / 60 + Number(col(line, 80, 83)) / 3600) * 15;
  const sign = col(line, 84, 84) === '-' ? -1 : 1;
  const dec =
    sign *
    (Number(col(line, 85, 86)) + Number(col(line, 87, 88)) / 60 + Number(col(line, 89, 90)) / 3600);
  const vmag = Number(vText);
  if (![ra, dec, vmag].every(Number.isFinite)) return null;
  return { hr, ra, dec, vmag };
}

/**
 * Parse the WGSN IAU-CSN table: HR number → proper name (ASCII column).
 * Fixed-width: Name/ASCII in characters 1–18, Designation in 37–49.
 * Rows designated by something other than HR (HD, exoplanet hosts) are ignored.
 */
export function parseIauNames(text: string): Map<number, string> {
  const names = new Map<number, string>();
  for (const line of text.split('\n')) {
    if (line.startsWith('#') || line.startsWith('$') || line.trim() === '') continue;
    const m = line.slice(36, 49).trim().match(/^HR (\d+)$/);
    if (!m) continue;
    const name = line.slice(0, 18).trim();
    if (name) names.set(Number(m[1]), name);
  }
  return names;
}

/** Stars no fainter than maxMag, in the ecliptic frame, sorted brightest first. */
export function buildStars(lines: string[], names: Map<number, string>, maxMag: number): Star[] {
  const stars: Star[] = [];
  for (const line of lines) {
    const s = parseBscLine(line);
    if (!s || s.vmag > maxMag) continue;
    const star: Star = { hr: s.hr, vmag: s.vmag, xyz: equatorialToEcliptic(s.ra, s.dec) };
    const name = names.get(s.hr);
    if (name) star.name = name;
    stars.push(star);
  }
  stars.sort((a, b) => a.vmag - b.vmag || a.hr - b.hr);
  return stars;
}

/** Compact form for public/data/stars.json. */
export function packStars(stars: Star[]): PackedStars {
  const names: Record<number, string> = {};
  const rows = stars.map((s): PackedStar => {
    if (s.name) names[s.hr] = s.name;
    return [round(s.xyz[0], 4), round(s.xyz[1], 4), round(s.xyz[2], 4), round(s.vmag, 2), s.hr];
  });
  return { v: 1, stars: rows, names };
}

/**
 * One entry per d3-celestial line feature. Ids are not unique (Serpens Caput and
 * Cauda are both "Ser"), so the n-th feature with an id takes the n-th name with it.
 * d3-celestial RA runs −180…180 degrees.
 */
export function buildConstellations(d3Lines: D3Lines, d3Names: D3Names): Constellation[] {
  const byId = new Map<string, string[]>();
  for (const f of d3Names.features) {
    const list = byId.get(f.id) ?? [];
    list.push(f.properties.name);
    byId.set(f.id, list);
  }
  const seen = new Map<string, number>();
  return d3Lines.features.map((f) => {
    const n = seen.get(f.id) ?? 0;
    seen.set(f.id, n + 1);
    const list = byId.get(f.id);
    const name = list?.[n] ?? list?.[0] ?? f.id;
    const lines = f.geometry.coordinates.map((poly) =>
      poly.map(([ra, dec]): Vec3Tuple => {
        const v = equatorialToEcliptic(ra < 0 ? ra + 360 : ra, dec);
        return [round(v[0], 4), round(v[1], 4), round(v[2], 4)];
      }),
    );
    return { id: f.id, name, lines };
  });
}
