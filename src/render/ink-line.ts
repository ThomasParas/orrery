import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import type { SharedUniforms } from './uniforms';

export interface InkLineOptions {
  /** CSS pixels. */
  linewidth: number;
  opacity: number;
}

/**
 * A `LineMaterial` whose colour comes from the shared palette uniforms. Vertex colours
 * carry two numbers, not a colour: r is how far the ink is lightened toward paper, g is
 * an alpha multiplier (b is unused). Theme fades reach the lines with no CPU work.
 * Call `material.resolution.set(cssWidth, cssHeight)` on resize.
 */
export function createInkLineMaterial(shared: SharedUniforms, opts: InkLineOptions): LineMaterial {
  const material = new LineMaterial({
    linewidth: opts.linewidth,
    worldUnits: false,
    vertexColors: true,
    transparent: true,
    dashed: false,
    opacity: opts.opacity,
    depthWrite: false,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uInk = shared.uInk;
    shader.uniforms.uPaper = shared.uPaper;
    shader.fragmentShader = 'uniform vec3 uInk;\nuniform vec3 uPaper;\n' + shader.fragmentShader
      .replace('#include <color_fragment>', 'diffuseColor.rgb = mix(uInk, uPaper, vColor.r);\nalpha *= vColor.g;')
      // Palette values are used raw everywhere else; no tone mapping or colour-space change.
      .replace('#include <tonemapping_fragment>', '')
      .replace('#include <colorspace_fragment>', '');
  };
  material.customProgramCacheKey = () => 'orrery-ink-line';
  return material;
}

/** Vertex "colours" for `createInkLineMaterial`: uniform lightening and alpha. */
export function plainInk(vertexCount: number, lighten = 0, alpha = 1): number[] {
  const out: number[] = [];
  for (let i = 0; i < vertexCount; i++) out.push(lighten, alpha, 0);
  return out;
}
