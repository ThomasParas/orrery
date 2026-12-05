import * as THREE from 'three';
import type { Palette } from './palette';

/**
 * Uniforms shared by reference across every engraved material: spreading this
 * object into a ShaderMaterial's `uniforms` copies the references, so one
 * update reaches all of them.
 */
export interface SharedUniforms {
  [name: string]: THREE.IUniform;
  uPaper: THREE.IUniform<THREE.Vector3>;
  uInk: THREE.IUniform<THREE.Vector3>;
  uWashOpacity: THREE.IUniform<number>;
  uPolarity: THREE.IUniform<number>;
  /** Drawing-buffer size in device pixels. */
  uResolution: THREE.IUniform<THREE.Vector2>;
  uPixelRatio: THREE.IUniform<number>;
  /** Gap between hatch lines, in CSS pixels. */
  uLineSpacingPx: THREE.IUniform<number>;
  /** Thickest hatch line, in CSS pixels. */
  uLineWidthPx: THREE.IUniform<number>;
  /** Wash misregistration, in CSS pixels. */
  uWashOffsetPx: THREE.IUniform<THREE.Vector2>;
}

export function createSharedUniforms(palette: Palette): SharedUniforms {
  const u: SharedUniforms = {
    uPaper: { value: new THREE.Vector3() },
    uInk: { value: new THREE.Vector3() },
    uWashOpacity: { value: 0 },
    uPolarity: { value: 0 },
    uResolution: { value: new THREE.Vector2(1, 1) },
    uPixelRatio: { value: 1 },
    uLineSpacingPx: { value: 5 },
    uLineWidthPx: { value: 1.6 },
    uWashOffsetPx: { value: new THREE.Vector2(1.5, -1) },
  };
  applyPalette(u, palette);
  return u;
}

export function applyPalette(u: SharedUniforms, p: Palette): void {
  u.uPaper.value.set(p.paper[0], p.paper[1], p.paper[2]);
  u.uInk.value.set(p.ink[0], p.ink[1], p.ink[2]);
  u.uWashOpacity.value = p.washOpacity;
  u.uPolarity.value = p.polarity;
}

export function setViewport(u: SharedUniforms, renderer: THREE.WebGLRenderer): void {
  renderer.getDrawingBufferSize(u.uResolution.value);
  u.uPixelRatio.value = renderer.getPixelRatio();
}
