import * as THREE from 'three';
import { NOISE_GLSL } from './glsl';
import type { SharedUniforms } from './uniforms';

/** A full-screen quad behind everything: parchment grain, or the night ground with faint speckle. */
export function createPaper(shared: SharedUniforms): THREE.Mesh {
  const material = new THREE.ShaderMaterial({
    uniforms: { ...shared },
    depthTest: false,
    depthWrite: false,
    vertexShader: /* glsl */ `
      void main() {
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uPaper;
      uniform float uPolarity;
      uniform vec2 uResolution;
      uniform float uPixelRatio;
      ${NOISE_GLSL}
      void main() {
        vec2 css = gl_FragCoord.xy / uPixelRatio;
        float mottle = fbm(css * 0.006);
        float fibres = fbm(css * vec2(0.09, 0.022));
        vec3 col = uPaper * (0.93 + 0.1 * mottle + 0.035 * (fibres - 0.5));
        float speck = step(0.9985, hash12(floor(css)));
        col += speck * 0.12 * uPolarity;
        vec2 uv = gl_FragCoord.xy / uResolution - 0.5;
        uv.x *= uResolution.x / uResolution.y;
        col *= mix(1.0, 0.8, smoothstep(0.45, 1.0, length(uv)));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  return mesh;
}
