/** Hash and value noise with a fixed seed, so every frame and every test run match. */
export const NOISE_GLSL = /* glsl */ `
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float valueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x),
             mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float sum = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 4; i++) {
    sum += amp * valueNoise(p);
    p *= 2.03;
    amp *= 0.5;
  }
  return sum;
}
`;

/**
 * Engraved hatching with a constant on-screen spacing.
 *
 * x is a coordinate in "line units" (one line per unit at density 1) and w is
 * its change per device pixel. The density is chosen in powers of two so lines
 * sit spacingPx apart. Between densities, the in-between lines of the next
 * finer set fade in: each finer set contains every coarser line, so zooming
 * never shows a jump.
 */
export const HATCH_GLSL = /* glsl */ `
float lineCoverage(float x, float w, float widthPx) {
  float d = abs(fract(x + 0.5) - 0.5);   // distance to nearest line, in line units
  float dPx = d / max(w, 1e-6);          // ... in device pixels
  float halfW = 0.5 * widthPx;
  return 1.0 - smoothstep(halfW - 0.5, halfW + 0.5, dPx);
}
float hatchFamily(float x, float w, float spacingPx, float widthPx) {
  float k = log2(1.0 / (spacingPx * max(w, 1e-6)));
  float k0 = floor(k);
  float t = k - k0;
  float m0 = exp2(k0);
  float c0 = lineCoverage(x * m0, w * m0, widthPx);
  float c1 = lineCoverage(x * m0 * 2.0, w * m0 * 2.0, widthPx);
  return mix(c0, c1, t);
}
`;
