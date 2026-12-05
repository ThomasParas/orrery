import * as THREE from 'three';

const loader = new THREE.TextureLoader();
const BASE = `${import.meta.env.BASE_URL}textures/`;
export const TEXTURED = new Set(['sun', 'mercury', 'venus', 'earth', 'moon', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune']);

/** Resolves to null (and the body falls back to procedural tone) if the file fails. */
export function loadBodyTexture(id: string): Promise<THREE.Texture | null> {
  if (!TEXTURED.has(id)) return Promise.resolve(null);
  return loader.loadAsync(`${BASE}${id}.jpg`).then((t) => {
    t.colorSpace = THREE.NoColorSpace;   // raw values; the shader takes luminance
    t.anisotropy = 4;
    return t;
  }, () => null);
}
