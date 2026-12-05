// Build the sky dome data: data/sky/* → public/data/stars.json, public/data/constellations.json.
// Run with `npm run build:sky` (Node 24 strips the types). Reads local files only.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildConstellations,
  buildStars,
  packStars,
  parseIauNames,
  type D3Lines,
  type D3Names,
} from '../src/sky/catalogue.ts';

const MAX_MAG = 6.5;

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const sky = (f: string): string => readFileSync(join(root, 'data/sky', f), 'utf8');
const outDir = join(root, 'public/data');

const names = parseIauNames(sky('iau-csn.txt'));
const stars = buildStars(sky('bsc5.dat').split('\n'), names, MAX_MAG);
const constellations = buildConstellations(
  JSON.parse(sky('constellations.lines.json')) as D3Lines,
  JSON.parse(sky('constellations.json')) as D3Names,
);

mkdirSync(outDir, { recursive: true });
const starsJson = JSON.stringify(packStars(stars));
const consJson = JSON.stringify({ v: 1, constellations });
writeFileSync(join(outDir, 'stars.json'), starsJson);
writeFileSync(join(outDir, 'constellations.json'), consJson);

const named = stars.filter((s) => s.name).length;
console.log(`stars.json: ${stars.length} stars (V ≤ ${MAX_MAG}), ${named} named, ${starsJson.length} bytes`);
console.log(`constellations.json: ${constellations.length} figures, ${consJson.length} bytes`);
