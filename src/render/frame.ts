import * as THREE from 'three';
import type { Vec3 } from '../sim/vec';

/** Sim ecliptic frame (x, y, z) → three.js (x, z, −y): ecliptic in XZ, north is +Y. */
export function toThree(v: Vec3): THREE.Vector3 {
  return new THREE.Vector3(v.x, v.z, -v.y);
}
export function toThreeInto(v: Vec3, out: THREE.Vector3): THREE.Vector3 {
  return out.set(v.x, v.z, -v.y);
}
