import * as THREE from 'three';
import { HATCH_GLSL, NOISE_GLSL } from './glsl';
import { hexToRgb } from './palette';
import type { SharedUniforms } from './uniforms';

export interface EngravedBodyOptions {
  radius: number;
  /** Wash colour, #rrggbb. */
  tint: string;
  /** 0..1 strength of procedural latitude bands (a stand-in for surface maps until Plan 3). */
  bands: number;
  /** Optional surface map: its luminance sets the tone (colour is ignored). */
  map?: THREE.Texture | null;
}

export interface EngravedBody {
  group: THREE.Group;
  uniforms: {
    uTint: THREE.IUniform<THREE.Vector3>;
    uBands: THREE.IUniform<number>;
    uMapContrast: THREE.IUniform<number>;
  };
  /** Turn the body on its axis (radians), about its local +Y (north). */
  setSpin(angle: number): void;
  /** Use a surface map for tone, or null to go back to procedural bands. */
  setMap(texture: THREE.Texture | null): void;
  /** Where the light comes from, in world space. */
  setSunPosition(v: THREE.Vector3): void;
  /**
   * Point the body's local +Y along `north` (world space, unit). With `node`, local +X
   * (the prime meridian at spin 0) lies along it, projected onto the equator; without
   * it, the shortest rotation from +Y is used and the twist is arbitrary.
   */
  setAxis(north: THREE.Vector3, node?: THREE.Vector3): void;
}

const VERTEX = /* glsl */ `
  uniform vec2 uResolution;
  uniform float uPixelRatio;
  uniform vec2 uOffsetPx;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vObjNormal;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorldPos = world.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    vObjNormal = normal;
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
  uniform vec3 uTint;
  uniform float uBands;
  uniform sampler2D uMap;
  uniform float uHasMap;
  uniform float uMapContrast;
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vObjNormal;
  ${NOISE_GLSL}
  ${HATCH_GLSL}
  const float PI = 3.141592653589793;
  float latitudeOf(vec3 n) { return asin(clamp(n.y, -1.0, 1.0)); }
  /** Lit-ness 0..1: soft Lambert from the Sun times the surface albedo. */
  float toneAt(vec3 n, vec3 worldN) {
    vec3 L = normalize(uSunPos - vWorldPos);
    float light = smoothstep(-0.05, 0.6, dot(worldN, L));
    float lat = latitudeOf(n);
    float band = 0.5 + 0.5 * sin(lat * 14.0 + 1.3 * sin(lat * 5.0));
    float albedo;
    if (uHasMap > 0.5) {
      float g = dot(texture2D(uMap, vUv).rgb, vec3(0.299, 0.587, 0.114));
      albedo = mix(1.0, g * 1.25, uMapContrast);   // the texture darkens, never lightens past paper
    } else {
      albedo = 1.0 - uBands * band;
    }
    return light * albedo;
  }
`;

const LINE_FRAGMENT = /* glsl */ `
  ${SHARED_FRAGMENT}
  void main() {
    vec3 n = normalize(vObjNormal);
    vec3 N = normalize(vWorldNormal);
    float tone = toneAt(n, N);
    // How much line this pixel wants: darkness on parchment, light on the night plate.
    float amount = mix(1.0 - tone, tone, uPolarity);

    float spacing = uLineSpacingPx * uPixelRatio;
    float maxW = uLineWidthPx * uPixelRatio;

    // Family 1: latitude circles, 64 line units from pole to pole.
    float lat = latitudeOf(n);
    float x1 = lat * (64.0 / PI);
    float w1 = fwidth(x1);

    // Family 2: meridians, 128 line units per turn, seam-free (see plan Task 6).
    float lonA = atan(n.z, n.x);
    float lonB = atan(-n.z, -n.x) + PI;
    float xA = lonA * (64.0 / PI);
    float xB = lonB * (64.0 / PI);
    float wA = fwidth(xA);
    float wB = fwidth(xB);
    float x2 = wA < wB ? xA : xB;
    float w2 = min(wA, wB);

    // Family 3: a helix of latitude plus longitude, for the deepest darks.
    float x3 = x1 + x2;
    float w3 = w1 + w2;

    float s1 = smoothstep(0.15, 0.4, amount);
    float s2 = smoothstep(0.42, 0.7, amount);
    float s3 = smoothstep(0.72, 0.95, amount);

    float c1 = hatchFamily(x1, w1, spacing, mix(0.5, maxW, s1)) * s1;
    float c2 = hatchFamily(x2, w2, spacing * 1.15, mix(0.5, maxW * 0.85, s2)) * s2;
    float c3 = hatchFamily(x3, w3, spacing * 1.3, mix(0.5, maxW * 0.7, s3)) * s3;

    // Engraved outline at the silhouette.
    vec3 V = normalize(cameraPosition - vWorldPos);
    float facing = dot(N, V);
    float outline = 1.0 - smoothstep(0.0, fwidth(facing) * maxW * 1.1, facing);

    float coverage = clamp(max(max(c1, c2), max(c3, outline)), 0.0, 1.0);
    gl_FragColor = vec4(uInk, coverage);
  }
`;

const WASH_FRAGMENT = /* glsl */ `
  ${SHARED_FRAGMENT}
  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec2 css = gl_FragCoord.xy / uPixelRatio;
    float pigment = 0.7 + 0.45 * fbm(css * 0.035);
    float strength = clamp(uWashOpacity * pigment, 0.0, 1.0);
    // Parchment: the tint multiplies the paper. Night: gouache, laid over the dark ground.
    vec3 onPaper = mix(uPaper, uPaper * uTint, strength);
    // On the night plate the shadowed side sinks back into the dark ground.
    float lit = smoothstep(-0.05, 0.6, dot(N, normalize(uSunPos - vWorldPos)));
    vec3 onNight = mix(uPaper, uTint * 0.9, strength * mix(0.18, 1.0, lit));
    vec3 col = mix(onPaper, onNight, uPolarity);
    // An uneven brushed edge just inside the outline.
    float edge = 0.06 + 0.08 * fbm(css * 0.08);
    float alpha = smoothstep(0.0, edge, dot(N, V));
    gl_FragColor = vec4(col, alpha);
  }
`;

const Y_AXIS = new THREE.Vector3(0, 1, 0);

export function createEngravedBody(shared: SharedUniforms, opts: EngravedBodyOptions): EngravedBody {
  const tint = hexToRgb(opts.tint);
  const own = {
    uSunPos: { value: new THREE.Vector3(0, 0, 0) },
    uTint: { value: new THREE.Vector3(tint[0], tint[1], tint[2]) },
    uBands: { value: opts.bands },
    uMap: { value: opts.map ?? null } as THREE.IUniform<THREE.Texture | null>,
    uHasMap: { value: opts.map ? 1 : 0 },
    uMapContrast: { value: 0.85 },
  };
  const geometry = new THREE.SphereGeometry(opts.radius, 96, 64);

  const wash = new THREE.Mesh(
    geometry,
    new THREE.ShaderMaterial({
      uniforms: { ...shared, ...own, uOffsetPx: shared.uWashOffsetPx },
      vertexShader: VERTEX,
      fragmentShader: WASH_FRAGMENT,
      transparent: true,
      depthWrite: false,
      // The misregistered wash sits a pixel or two off the depth prepass; pull it
      // forward so its own body's depth never hides it (nearer bodies still do).
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    }),
  );
  wash.renderOrder = 0;

  // Depth only, opaque, so it draws before every transparent pass: bodies behind this
  // one are hidden even where its line pass leaves gaps between lines.
  const depth = new THREE.Mesh(
    geometry,
    new THREE.ShaderMaterial({
      uniforms: { ...shared, uOffsetPx: { value: new THREE.Vector2(0, 0) } },
      vertexShader: VERTEX,
      fragmentShader: 'void main() { gl_FragColor = vec4(0.0); }',
      colorWrite: false,
    }),
  );

  const lines = new THREE.Mesh(
    geometry,
    new THREE.ShaderMaterial({
      uniforms: { ...shared, ...own, uOffsetPx: { value: new THREE.Vector2(0, 0) } },
      vertexShader: VERTEX,
      fragmentShader: LINE_FRAGMENT,
      transparent: true,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  lines.renderOrder = 1;

  const spinner = new THREE.Group();
  spinner.add(depth, wash, lines);
  const group = new THREE.Group();
  group.add(spinner);

  const basis = new THREE.Matrix4();
  const x = new THREE.Vector3();
  const z = new THREE.Vector3();

  return {
    group,
    uniforms: { uTint: own.uTint, uBands: own.uBands, uMapContrast: own.uMapContrast },
    setSpin(angle) {
      spinner.rotation.y = angle;
    },
    setMap(texture) {
      own.uMap.value = texture;
      own.uHasMap.value = texture ? 1 : 0;
    },
    setSunPosition(v) {
      own.uSunPos.value.copy(v);
    },
    setAxis(north, node) {
      if (node) {
        // x = node with its north component removed; z = x × y completes a right-handed basis.
        x.copy(node).addScaledVector(north, -node.dot(north));
        if (x.lengthSq() > 1e-12) {
          x.normalize();
          z.crossVectors(x, north);
          basis.makeBasis(x, north, z);
          group.quaternion.setFromRotationMatrix(basis);
          return;
        }
      }
      group.quaternion.setFromUnitVectors(Y_AXIS, north);
    },
  };
}
