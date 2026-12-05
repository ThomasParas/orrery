import * as THREE from 'three';
import { HATCH_GLSL, NOISE_GLSL } from './glsl';
import { hexToRgb } from './palette';
import type { SharedUniforms } from './uniforms';

/** C ring inner edge and A ring outer edge, in Saturn radii. */
export const RING_INNER = 1.24;
export const RING_OUTER = 2.27;
const TINT = hexToRgb('#d8bb7a');

export interface SaturnRings {
  /** Add to Saturn's tilted group (not its spinner) so the rings lie in its equator. */
  group: THREE.Group;
  /** World positions of the planet's centre and of the Sun, for the planet's shadow. */
  update(planetCentre: THREE.Vector3, sunPos: THREE.Vector3): void;
}

const VERTEX = /* glsl */ `
  uniform vec2 uResolution;
  uniform float uPixelRatio;
  uniform vec2 uOffsetPx;
  uniform float uPlanetRadius;
  varying vec3 vWorldPos;
  varying vec2 vRing;   // ring-plane coordinates in planet radii
  void main() {
    vRing = position.xz / uPlanetRadius;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorldPos = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
    gl_Position.xy += uOffsetPx * uPixelRatio * 2.0 / uResolution * gl_Position.w;
  }
`;

const SHARED_FRAGMENT = /* glsl */ `
  uniform vec3 uPaper;
  uniform vec3 uInk;
  uniform float uWashOpacity;
  uniform float uPolarity;
  uniform float uPixelRatio;
  uniform float uLineSpacingPx;
  uniform float uLineWidthPx;
  uniform vec3 uSunPos;
  uniform vec3 uPlanetCentre;
  uniform float uPlanetRadius;
  uniform sampler2D uProfile;
  uniform float uHasProfile;
  uniform vec3 uTint;
  varying vec3 vWorldPos;
  varying vec2 vRing;
  ${NOISE_GLSL}
  ${HATCH_GLSL}
  const float PI = 3.141592653589793;
  const float R_IN = ${RING_INNER.toFixed(2)};
  const float R_OUT = ${RING_OUTER.toFixed(2)};

  /** Optical density 0..1 at radius r (planet radii). */
  float densityAt(float r) {
    float u = (r - R_IN) / (R_OUT - R_IN);
    if (uHasProfile > 0.5) return texture2D(uProfile, vec2(clamp(u, 0.0, 1.0), 0.5)).a;
    // Built-in profile: faint C ring, dense B ring, the Cassini division, the A ring with Encke's gap.
    float d = 0.18;
    d = mix(d, 0.9, smoothstep(1.51, 1.55, r));
    d = mix(d, 0.06, smoothstep(1.94, 1.96, r));
    d = mix(d, 0.6, smoothstep(2.02, 2.04, r));
    d *= 1.0 - 0.8 * (smoothstep(2.205, 2.21, r) - smoothstep(2.22, 2.225, r));
    return d;
  }

  /** 1 where the ray from this point toward the Sun meets the planet. */
  float inShadow() {
    vec3 L = normalize(uSunPos - vWorldPos);
    vec3 oc = vWorldPos - uPlanetCentre;
    float b = dot(oc, L);
    float c = dot(oc, oc) - uPlanetRadius * uPlanetRadius;
    float disc = b * b - c;
    if (disc <= 0.0) return 0.0;
    float t = -b - sqrt(disc);
    return t > 0.0 ? 1.0 : 0.0;
  }
`;

const LINE_FRAGMENT = /* glsl */ `
  ${SHARED_FRAGMENT}
  void main() {
    float r = length(vRing);
    if (r < R_IN || r > R_OUT) discard;
    float density = densityAt(r);
    float shadow = inShadow();
    float spacing = uLineSpacingPx * uPixelRatio;
    float maxW = uLineWidthPx * uPixelRatio;

    // Concentric lines at a constant on-screen spacing; denser ring, heavier line.
    float x1 = r * 40.0;
    float w1 = fwidth(x1);
    float s1 = smoothstep(0.03, 0.35, density);
    float c1 = hatchFamily(x1, w1, spacing, mix(0.5, maxW, density)) * s1;

    // Radial cross family for the planet's shadow (seam-free, as in the body shader).
    float aA = atan(vRing.y, vRing.x);
    float aB = atan(-vRing.y, -vRing.x) + PI;
    float xA = aA * (128.0 / PI);
    float xB = aB * (128.0 / PI);
    float wA = fwidth(xA);
    float wB = fwidth(xB);
    float x2 = wA < wB ? xA : xB;
    float w2 = min(wA, wB);
    float c2 = hatchFamily(x2, w2, spacing * 1.1, maxW * 0.8) * shadow * max(s1, 0.4);

    // Engraved edges of the system and of the Cassini division.
    float fr = fwidth(r);
    float edges = 1.0 - smoothstep(0.0, fr * maxW * 0.7,
        min(min(abs(r - R_IN), abs(r - R_OUT)), min(abs(r - 1.95), abs(r - 2.03))));

    // Parchment: the shadow adds a second family. Night: lines are light, the shadow has none.
    float onPaper = max(max(c1, c2), edges);
    float onNight = max(c1, edges * 0.6) * (1.0 - shadow);
    float coverage = clamp(mix(onPaper, onNight, uPolarity), 0.0, 1.0);
    if (coverage < 0.004) discard;
    gl_FragColor = vec4(uInk, coverage);
  }
`;

const WASH_FRAGMENT = /* glsl */ `
  ${SHARED_FRAGMENT}
  void main() {
    float r = length(vRing);
    if (r < R_IN || r > R_OUT) discard;
    float density = densityAt(r);
    float shadow = inShadow();
    vec2 css = gl_FragCoord.xy / uPixelRatio;
    float pigment = 0.7 + 0.45 * fbm(css * 0.035);
    // Half the bodies' wash strength, scaled by how much ring there is.
    float strength = clamp(uWashOpacity * 0.5 * pigment * density, 0.0, 1.0);
    vec3 onPaper = uPaper * uTint;
    vec3 onNight = uTint * 0.9;
    vec3 col = mix(onPaper, onNight, uPolarity);
    strength *= mix(1.0, mix(1.0, 0.18, shadow), uPolarity);
    gl_FragColor = vec4(col, strength);
  }
`;

export function createSaturnRings(shared: SharedUniforms, planetRadius: number): SaturnRings {
  const own = {
    uSunPos: { value: new THREE.Vector3() },
    uPlanetCentre: { value: new THREE.Vector3() },
    uPlanetRadius: { value: planetRadius },
    uProfile: { value: null } as THREE.IUniform<THREE.Texture | null>,
    uHasProfile: { value: 0 },
    uTint: { value: new THREE.Vector3(TINT[0], TINT[1], TINT[2]) },
  };
  const geometry = new THREE.RingGeometry(RING_INNER * planetRadius, RING_OUTER * planetRadius, 256, 1);
  geometry.rotateX(-Math.PI / 2);   // the XY ring now lies in the local XZ plane: the equator

  const common = {
    vertexShader: VERTEX,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  };
  const wash = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    ...common,
    uniforms: { ...shared, ...own, uOffsetPx: shared.uWashOffsetPx },
    fragmentShader: WASH_FRAGMENT,
  }));
  // After the bodies' washes (0), before their lines (1).
  wash.renderOrder = 0.5;
  const lines = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    ...common,
    uniforms: { ...shared, ...own, uOffsetPx: { value: new THREE.Vector2(0, 0) } },
    fragmentShader: LINE_FRAGMENT,
  }));
  // After the planet's own lines, so the near half of the rings crosses over them.
  lines.renderOrder = 1.5;

  const group = new THREE.Group();
  group.name = 'saturn-rings';
  group.add(wash, lines);

  new THREE.TextureLoader().loadAsync(`${import.meta.env.BASE_URL}textures/saturn-ring.png`).then((t) => {
    t.colorSpace = THREE.NoColorSpace;
    t.wrapS = THREE.ClampToEdgeWrapping;
    own.uProfile.value = t;
    own.uHasProfile.value = 1;
  }, () => {
    // Keep the built-in profile.
  });

  return {
    group,
    update(planetCentre, sunPos) {
      own.uPlanetCentre.value.copy(planetCentre);
      own.uSunPos.value.copy(sunPos);
    },
  };
}
