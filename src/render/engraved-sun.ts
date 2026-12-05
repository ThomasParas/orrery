import * as THREE from 'three';
import { HATCH_GLSL, NOISE_GLSL } from './glsl';
import { hexToRgb } from './palette';
import type { SharedUniforms } from './uniforms';

export interface EngravedSun {
  mesh: THREE.Mesh;
  /** Keep the disc facing the camera. Call once per frame. */
  face(camera: THREE.Camera): void;
}

const GOLD = hexToRgb('#d9a441');

/** The classic engraved Sun: a tinted disc ringed by alternating long and short straight rays. */
export function createEngravedSun(shared: SharedUniforms, size: number): EngravedSun {
  const material = new THREE.ShaderMaterial({
    uniforms: { ...shared, uGold: { value: new THREE.Vector3(GOLD[0], GOLD[1], GOLD[2]) } },
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uPaper;
      uniform vec3 uInk;
      uniform vec3 uGold;
      uniform float uWashOpacity;
      uniform float uPolarity;
      uniform float uPixelRatio;
      uniform float uLineWidthPx;
      varying vec2 vUv;
      ${NOISE_GLSL}
      ${HATCH_GLSL}
      const float PI = 3.141592653589793;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float discR = 0.34;
        float lineW = uLineWidthPx * uPixelRatio;

        // Rays: 96 around the circle, seam-free (two atans, as in the body shader).
        float aA = atan(p.y, p.x);
        float aB = atan(-p.y, -p.x) + PI;
        float xA = aA * (48.0 / PI);
        float xB = aB * (48.0 / PI);
        float wA = fwidth(xA);
        float wB = fwidth(xB);
        float x = wA < wB ? xA : xB;
        float w = min(wA, wB);
        float index = floor(x + 0.5);
        float isLong = 1.0 - mod(index, 2.0);
        float reach = mix(0.68, 0.97, isLong);
        float along = smoothstep(discR + 0.04, discR + 0.08, r) * (1.0 - smoothstep(reach - 0.12, reach, r));
        float taper = mix(lineW, lineW * 0.4, smoothstep(discR, reach, r));
        float rays = lineCoverage(x, w, taper) * along;

        // Disc outline, two rings like an engraved border.
        float fr = fwidth(r);
        float ring1 = 1.0 - smoothstep(0.0, fr * lineW, abs(r - discR));
        float ring2 = 1.0 - smoothstep(0.0, fr * lineW * 0.6, abs(r - discR * 0.86));
        float ink = max(rays, max(ring1, ring2));

        // Gold wash inside the disc.
        vec2 css = gl_FragCoord.xy / uPixelRatio;
        float inside = 1.0 - smoothstep(discR - fr * 2.0, discR, r);
        float pigment = 0.75 + 0.4 * fbm(css * 0.04);
        float strength = clamp(uWashOpacity * pigment, 0.0, 1.0) * inside;
        vec3 onPaper = mix(uPaper, uPaper * uGold, strength);
        vec3 onNight = mix(uPaper, uGold, strength);
        vec3 fill = mix(onPaper, onNight, uPolarity);

        vec3 col = mix(fill, uInk, ink);
        float alpha = max(ink, inside);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), material);
  mesh.renderOrder = 0;
  return {
    mesh,
    face(camera) {
      mesh.quaternion.copy(camera.quaternion);
    },
  };
}
