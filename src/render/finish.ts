import * as THREE from 'three';
import { NOISE_GLSL } from './glsl';
import type { SharedUniforms } from './uniforms';

export interface Finish {
  mesh: THREE.Mesh;
  /** 0 turns the pass off; 1 is the tuned strength. */
  strength: THREE.IUniform<number>;
}

/**
 * The final paper pass: a full-screen quad drawn last that presses a fixed paper grain into
 * everything, line work included, so ink and paper read as one printed surface.
 *
 * Blending is `out = src.rgb × 1 + dst × src.a`: alpha carries the multiply (parchment
 * grain, ≤ 1) and rgb the additive speckle (night). Fragment outputs are clamped to [0, 1],
 * so the multiply can only darken.
 */
export function createFinish(shared: SharedUniforms): Finish {
  const strength = { value: 1 };
  const material = new THREE.ShaderMaterial({
    uniforms: { ...shared, uStrength: strength },
    depthTest: false,
    depthWrite: false,
    transparent: true,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.SrcAlphaFactor,
    vertexShader: /* glsl */ `
      void main() {
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uInk;
      uniform float uPolarity;
      uniform float uPixelRatio;
      uniform float uStrength;
      ${NOISE_GLSL}
      void main() {
        vec2 css = gl_FragCoord.xy / uPixelRatio;
        // Fine tooth (per CSS px) over a slower cloud, both fixed to the screen like paper.
        float tooth = hash12(floor(css * 1.5) + 17.0);
        float cloud = fbm(css * 0.035 + 3.1);
        float grain = clamp(0.55 * tooth + 0.45 * cloud, 0.0, 1.0);
        // Parchment: col *= 0.94 + 0.06 grain (never past 1, so it only darkens).
        float mul = mix(1.0, 0.94 + 0.06 * grain, uStrength * (1.0 - uPolarity));
        // Night: a faint pale speckle, +0.02 at most.
        float speck = step(0.93, tooth) * cloud;
        vec3 add = uInk * 0.02 * speck * uStrength * uPolarity;
        gl_FragColor = vec4(add, mul);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  mesh.name = 'finish';
  mesh.frustumCulled = false;
  mesh.renderOrder = 1000;
  return { mesh, strength };
}
