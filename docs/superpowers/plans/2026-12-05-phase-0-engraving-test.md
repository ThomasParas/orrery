# Phase 0: Scaffold and Engraving Test Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stand up the orrery project and prove the engraved look. The test scene has
an engraved Sun and two hatched, hand-tinted spheres, zoomable from far to near, in
both the parchment and night-plate themes. Thomas then approves the look before
Phase 1.

**Architecture:** This is a Vite + TypeScript project using plain three.js. The look
lives in two custom `ShaderMaterial`s:

- **Lines:** ink, alpha only. Hatching follows the sphere's form, and line spacing
  is held constant on screen by blending between power-of-two line densities using
  `fwidth`.
- **Wash:** an opaque tint with noise, offset a pixel or two from the line work.

Every colour and tuning value is a uniform shared by reference across materials, so
switching theme is a blend between two palettes. Colours are passed as raw sRGB
triples, never as `THREE.Color`, so they reach the screen exactly as specified.

**Tech Stack:** Node 24, Vite 8.4, TypeScript 7.0 (strict), three 0.187, Vitest 5.1,
lil-gui 0.21 (tuning panel only), @fontsource Old Standard TT and Cinzel.

**Spec:** `docs/superpowers/specs/2026-12-05-orrery-design.md`. This plan covers
spec §11 Phase 0, plus the parts of §5 (rendering) and §7 (theme) that Phase 0 needs.

---

## Plan roadmap (later plans, written after the Phase 0 checkpoint)

1. **This plan:** scaffold and engraving test.
2. **Simulation core:** `sim/` (clock, calendar, ephemeris, kepler, moons, bodies,
   scale) with Horizons fixtures. Pure TypeScript, no rendering.
3. **Scene:** all bodies, orbit lines, the ecliptic ring, the asteroid belt, the
   sky dome, the camera module, and the final paper pass.
4. **Interface:** regulator, info card, catalogue, layers, help, labels, phone note,
   and error plates.
5. **Publishing:** `publish:site`, budgets, Playwright and visual regression, meta
   tags, and the site card.
6. **Phase 2:** constellation figures.

## File structure (this plan)

| File | Responsibility |
|---|---|
| `package.json` | Scripts, dependencies, Node engine |
| `tsconfig.json` | Strict TypeScript for `src/` and config files |
| `vite.config.ts` | `base: '/orrery/'` and the Vitest config |
| `index.html` | Canvas, title cartouche, theme toggle, hint line |
| `.claude/launch.json` | Dev server entry for the browser preview |
| `src/style.css` | Page chrome: fonts, layout, button states |
| `src/main.ts` | Phase 0 test scene: renderer, camera, controls, loop, theme toggle, query-pinned views |
| `src/render/palette.ts` | `RGB`, `Palette`, `hexToRgb`, `PARCHMENT`, `NIGHT`, `mixPalette` |
| `src/render/theme.ts` | Reads and writes the site's `localStorage.theme`; toggle labels |
| `src/render/uniforms.ts` | Shared uniform objects; `applyPalette`; `setViewport` |
| `src/render/glsl.ts` | GLSL chunks: noise and hatching |
| `src/render/paper.ts` | Full-screen paper or night ground |
| `src/render/engraved-body.ts` | One body: wash mesh and line mesh |
| `src/render/engraved-sun.ts` | Camera-facing engraved Sun with rays |
| `src/tune.ts` | lil-gui panel, loaded only with `?tune` |
| `src/render/palette.test.ts`, `src/render/theme.test.ts` | Unit tests |

---

### Task 1: Scaffold the project

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/main.ts`, `src/style.css`, `.claude/launch.json`

- [ ] **Step 1: Write `package.json`**

```json
{
  "name": "orrery",
  "private": true,
  "version": "0.0.0",
  "type": "module",
  "engines": { "node": ">=24" },
  "scripts": {
    "dev": "vite",
    "build": "tsc --noEmit && vite build",
    "preview": "vite preview",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "test:watch": "vitest"
  }
}
```

- [ ] **Step 2: Install dependencies**

Run:
```bash
npm install three@0.187.0 lil-gui@0.21.0 @fontsource/old-standard-tt@5.3.0 @fontsource/cinzel@5.3.0
npm install -D typescript@~7.0.2 vite@^8.4.1 vitest@^5.1.2 @types/three@0.187.0
```
Expected: both finish with no `ERR!` lines, and `package.json` gains `dependencies`
and `devDependencies`.

- [ ] **Step 3: Write `tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "es2023",
    "lib": ["ES2023", "DOM", "DOM.Iterable"],
    "module": "esnext",
    "moduleResolution": "bundler",
    "types": ["vite/client"],
    "strict": true,
    "noEmit": true,
    "skipLibCheck": true,
    "verbatimModuleSyntax": true,
    "moduleDetection": "force",
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noFallthroughCasesInSwitch": true,
    "noImplicitOverride": true
  },
  "include": ["src", "vite.config.ts"]
}
```

- [ ] **Step 4: Write `vite.config.ts`**

```ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: '/orrery/',
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
});
```

- [ ] **Step 5: Write `index.html`**

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>An Orrery · engraving test</title>
  </head>
  <body>
    <canvas id="plate" aria-label="Engraved orrery test scene"></canvas>
    <header class="cartouche">
      <p class="cartouche__title">An Orrery</p>
      <p class="cartouche__sub">or a View of the Heavens · engraving test</p>
    </header>
    <button id="theme-toggle" class="plate-button" type="button"></button>
    <p class="hint">Drag to turn · scroll to zoom · T to change the plate</p>
    <script type="module" src="/src/main.ts"></script>
  </body>
</html>
```

- [ ] **Step 6: Write `src/style.css`**

```css
:root {
  --plate-paper: #efe4cc;
  --plate-ink: #2b2118;
  --ease-spring: cubic-bezier(0.23, 1, 0.32, 1);
}

html, body {
  margin: 0;
  height: 100%;
  overflow: hidden;
  background: var(--plate-paper);
  color: var(--plate-ink);
  font-family: 'Old Standard TT', Georgia, serif;
}

#plate {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
  touch-action: none;
}

.cartouche {
  position: fixed;
  top: 20px;
  left: 24px;
  padding: 10px 18px;
  border: 1px solid var(--plate-ink);
  outline: 1px solid var(--plate-ink);
  outline-offset: 3px;
  pointer-events: none;
}
.cartouche__title {
  margin: 0;
  font-family: 'Cinzel', serif;
  font-weight: 500;
  font-size: 22px;
  letter-spacing: 0.12em;
}
.cartouche__sub {
  margin: 2px 0 0;
  font-style: italic;
  font-size: 14px;
}

.plate-button {
  position: fixed;
  top: 24px;
  right: 24px;
  padding: 8px 14px;
  font: 500 13px 'Cinzel', serif;
  letter-spacing: 0.08em;
  color: var(--plate-ink);
  background: transparent;
  border: 1px solid var(--plate-ink);
  cursor: pointer;
  transition: transform 160ms var(--ease-spring), opacity 160ms var(--ease-spring);
}
.plate-button:hover { transform: translateY(-1px); }
.plate-button:active { transform: translateY(1px); opacity: 0.8; }
.plate-button:focus-visible { outline: 2px solid var(--plate-ink); outline-offset: 3px; }

.hint {
  position: fixed;
  bottom: 16px;
  left: 50%;
  transform: translateX(-50%);
  margin: 0;
  font-style: italic;
  font-size: 13px;
  opacity: 0.75;
  pointer-events: none;
}

.no-webgl {
  position: fixed;
  inset: 0;
  display: grid;
  place-items: center;
  font-size: 18px;
  font-style: italic;
  text-align: center;
  padding: 24px;
}
```

- [ ] **Step 7: Write a stub `src/main.ts`**

```ts
import './style.css';

console.info('orrery scaffold');
```

- [ ] **Step 8: Write `.claude/launch.json`**

```json
{
  "version": "0.0.1",
  "configurations": [
    {
      "name": "orrery",
      "runtimeExecutable": "npm",
      "runtimeArgs": ["run", "dev", "--", "--port", "5180", "--strictPort"],
      "port": 5180
    }
  ]
}
```

- [ ] **Step 9: Check that typecheck, build and test run**

Run: `npm run build && npx vitest run --passWithNoTests`
Expected: `tsc` prints nothing, Vite prints `✓ built in …`, and Vitest prints
`No test files found, exiting with code 0`.

- [ ] **Step 10: Commit**

```bash
git add package.json package-lock.json tsconfig.json vite.config.ts index.html src .claude/launch.json
git commit -m "Scaffold Vite + TypeScript + three.js project

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Palettes

**Files:**
- Create: `src/render/palette.ts`
- Test: `src/render/palette.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from 'vitest';
import { NIGHT, PARCHMENT, hexToRgb, mixPalette } from './palette';

describe('hexToRgb', () => {
  it('converts a 6-digit hex colour to 0..1 sRGB components', () => {
    expect(hexToRgb('#ff8000')).toEqual([1, 128 / 255, 0]);
  });

  it('accepts upper case', () => {
    expect(hexToRgb('#FFFFFF')).toEqual([1, 1, 1]);
  });

  it('rejects anything but #rrggbb', () => {
    expect(() => hexToRgb('#fff')).toThrow('#rrggbb');
    expect(() => hexToRgb('red')).toThrow('#rrggbb');
  });
});

describe('mixPalette', () => {
  it('returns the first palette at t = 0 and the second at t = 1', () => {
    expect(mixPalette(PARCHMENT, NIGHT, 0)).toEqual(PARCHMENT);
    expect(mixPalette(PARCHMENT, NIGHT, 1)).toEqual(NIGHT);
  });

  it('interpolates every field linearly', () => {
    const mid = mixPalette(PARCHMENT, NIGHT, 0.5);
    expect(mid.polarity).toBeCloseTo(0.5);
    expect(mid.paper[0]).toBeCloseTo((PARCHMENT.paper[0] + NIGHT.paper[0]) / 2);
    expect(mid.washOpacity).toBeCloseTo((PARCHMENT.washOpacity + NIGHT.washOpacity) / 2);
  });

  it('clamps t to 0..1', () => {
    expect(mixPalette(PARCHMENT, NIGHT, -2)).toEqual(PARCHMENT);
    expect(mixPalette(PARCHMENT, NIGHT, 7)).toEqual(NIGHT);
  });
});

describe('palettes', () => {
  it('parchment draws dark ink on light paper; night draws light lines on dark ground', () => {
    expect(PARCHMENT.polarity).toBe(0);
    expect(NIGHT.polarity).toBe(1);
    const lum = (c: readonly number[]) => c[0] + c[1] + c[2];
    expect(lum(PARCHMENT.paper)).toBeGreaterThan(lum(PARCHMENT.ink));
    expect(lum(NIGHT.paper)).toBeLessThan(lum(NIGHT.ink));
  });
});
```

- [ ] **Step 2: Run the test to check it fails**

Run: `npx vitest run src/render/palette.test.ts`
Expected: FAIL with `Failed to resolve import "./palette"`.

- [ ] **Step 3: Write `src/render/palette.ts`**

```ts
/** An sRGB colour with 0..1 components. Passed to shaders as-is (no colour management). */
export type RGB = readonly [number, number, number];

export interface Palette {
  /** Ground colour: parchment, or the night plate's dark ground. */
  paper: RGB;
  /** Line colour: sepia ink, or pale lines on the night plate. */
  ink: RGB;
  /** Strength of the hand-tinted wash, 0..1. */
  washOpacity: number;
  /** 0: lines mean darkness (parchment). 1: lines mean light (night plate). */
  polarity: number;
}

const HEX_COLOUR = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i;

export function hexToRgb(hex: string): RGB {
  const match = hex.match(HEX_COLOUR);
  if (!match) throw new Error(`Expected a #rrggbb colour, got "${hex}"`);
  return [
    parseInt(match[1], 16) / 255,
    parseInt(match[2], 16) / 255,
    parseInt(match[3], 16) / 255,
  ];
}

export const PARCHMENT: Palette = {
  paper: hexToRgb('#efe4cc'),
  ink: hexToRgb('#2b2118'),
  washOpacity: 0.55,
  polarity: 0,
};

export const NIGHT: Palette = {
  paper: hexToRgb('#0f1626'),
  ink: hexToRgb('#e9dfc4'),
  washOpacity: 0.7,
  polarity: 1,
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerpRgb = (a: RGB, b: RGB, t: number): RGB => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
  lerp(a[2], b[2], t),
];

export function mixPalette(a: Palette, b: Palette, t: number): Palette {
  const k = Math.min(1, Math.max(0, t));
  if (k === 0) return a;
  if (k === 1) return b;
  return {
    paper: lerpRgb(a.paper, b.paper, k),
    ink: lerpRgb(a.ink, b.ink, k),
    washOpacity: lerp(a.washOpacity, b.washOpacity, k),
    polarity: lerp(a.polarity, b.polarity, k),
  };
}
```

- [ ] **Step 4: Run the test to check it passes**

Run: `npx vitest run src/render/palette.test.ts`
Expected: PASS, 7 tests.

- [ ] **Step 5: Commit**

```bash
git add src/render/palette.ts src/render/palette.test.ts
git commit -m "Palettes for the parchment and night plates

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Theme read and write, shared with the site

The site stores `localStorage.theme` as `'light'` or `'dark'`. Nothing stored means
dark, the site's default. The orrery uses the same key, so the two stay in step.

**Files:**
- Create: `src/render/theme.ts`
- Test: `src/render/theme.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from 'vitest';
import { NIGHT, PARCHMENT } from './palette';
import { paletteFor, readTheme, toggleLabel, toggled, writeTheme } from './theme';

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    data,
  };
}

describe('readTheme', () => {
  it('maps the site value "light" to parchment', () => {
    expect(readTheme(memoryStorage({ theme: 'light' }))).toBe('parchment');
  });

  it('maps "dark", nothing stored, or anything unknown to night (the site default)', () => {
    expect(readTheme(memoryStorage({ theme: 'dark' }))).toBe('night');
    expect(readTheme(memoryStorage())).toBe('night');
    expect(readTheme(memoryStorage({ theme: 'sepia' }))).toBe('night');
  });

  it('falls back to night when storage throws (private mode)', () => {
    const broken = { getItem: () => { throw new Error('denied'); }, setItem: () => {} };
    expect(readTheme(broken)).toBe('night');
  });
});

describe('writeTheme', () => {
  it('writes the site values', () => {
    const s = memoryStorage();
    writeTheme(s, 'parchment');
    expect(s.data.get('theme')).toBe('light');
    writeTheme(s, 'night');
    expect(s.data.get('theme')).toBe('dark');
  });

  it('ignores storage that throws', () => {
    const broken = { getItem: () => null, setItem: () => { throw new Error('full'); } };
    expect(() => writeTheme(broken, 'night')).not.toThrow();
  });
});

describe('toggle helpers', () => {
  it('labels the toggle with where it goes, in the site wording', () => {
    expect(toggleLabel('night')).toBe('Praise the Sun');
    expect(toggleLabel('parchment')).toBe('Hail the Moon');
  });

  it('flips the theme', () => {
    expect(toggled('night')).toBe('parchment');
    expect(toggled('parchment')).toBe('night');
  });

  it('gives each theme its palette', () => {
    expect(paletteFor('parchment')).toBe(PARCHMENT);
    expect(paletteFor('night')).toBe(NIGHT);
  });
});
```

- [ ] **Step 2: Run the test to check it fails**

Run: `npx vitest run src/render/theme.test.ts`
Expected: FAIL with `Failed to resolve import "./theme"`.

- [ ] **Step 3: Write `src/render/theme.ts`**

```ts
import { NIGHT, PARCHMENT, type Palette } from './palette';

export type Theme = 'parchment' | 'night';

/** The key thomasparas.com uses; the orrery shares it so both stay in step. */
export const THEME_KEY = 'theme';

type ThemeStorage = Pick<Storage, 'getItem' | 'setItem'>;

export function readTheme(storage: ThemeStorage): Theme {
  try {
    return storage.getItem(THEME_KEY) === 'light' ? 'parchment' : 'night';
  } catch {
    return 'night';
  }
}

export function writeTheme(storage: ThemeStorage, theme: Theme): void {
  try {
    storage.setItem(THEME_KEY, theme === 'parchment' ? 'light' : 'dark');
  } catch {
    // Storage full or blocked: the toggle still works for this visit.
  }
}

export function toggled(theme: Theme): Theme {
  return theme === 'night' ? 'parchment' : 'night';
}

/** The button names where it goes, as the site's toggle does. */
export function toggleLabel(theme: Theme): string {
  return theme === 'night' ? 'Praise the Sun' : 'Hail the Moon';
}

export function paletteFor(theme: Theme): Palette {
  return theme === 'parchment' ? PARCHMENT : NIGHT;
}
```

- [ ] **Step 4: Run the test to check it passes**

Run: `npx vitest run src/render/theme.test.ts`
Expected: PASS, 8 tests.

- [ ] **Step 5: Commit**

```bash
git add src/render/theme.ts src/render/theme.test.ts
git commit -m "Theme shared with the site's localStorage key

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Shared uniforms and GLSL chunks

These are not unit-tested: there is no logic beyond plumbing, and GLSL is checked in
the browser in Task 9.

**Files:**
- Create: `src/render/uniforms.ts`, `src/render/glsl.ts`

- [ ] **Step 1: Write `src/render/uniforms.ts`**

```ts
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
```

- [ ] **Step 2: Write `src/render/glsl.ts`**

```ts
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
```

- [ ] **Step 3: Typecheck**

Run: `npm run typecheck`
Expected: no output, exit code 0.

- [ ] **Step 4: Commit**

```bash
git add src/render/uniforms.ts src/render/glsl.ts
git commit -m "Shared uniforms and hatching/noise GLSL

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Paper ground

**Files:**
- Create: `src/render/paper.ts`

- [ ] **Step 1: Write `src/render/paper.ts`**

```ts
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
```

- [ ] **Step 2: Typecheck**

Run: `npm run typecheck`
Expected: no output, exit code 0.

- [ ] **Step 3: Commit**

```bash
git add src/render/paper.ts
git commit -m "Paper and night ground

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Engraved body (wash and lines)

There are three hatch families, all seam-free:

- **Latitude circles** follow the form, and are the first layer.
- **Meridians** cross the first layer in the mid-darks. Longitude has a seam where
  `atan` wraps, so the shader computes it twice, with seams on opposite sides, and
  uses whichever has the smaller pixel derivative. With 128 line units per turn, the
  two agree on every line.
- **A latitude-plus-longitude helix** covers the deepest darks.

**Files:**
- Create: `src/render/engraved-body.ts`

- [ ] **Step 1: Write `src/render/engraved-body.ts`**

```ts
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
}

export interface EngravedBody {
  group: THREE.Group;
  uniforms: {
    uTint: THREE.IUniform<THREE.Vector3>;
    uBands: THREE.IUniform<number>;
  };
  /** Turn the body on its axis (radians). */
  setSpin(angle: number): void;
}

const VERTEX = /* glsl */ `
  uniform vec2 uResolution;
  uniform float uPixelRatio;
  uniform vec2 uOffsetPx;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vObjNormal;
  void main() {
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
    float light = smoothstep(-0.12, 0.9, dot(worldN, L));
    float lat = latitudeOf(n);
    float band = 0.5 + 0.5 * sin(lat * 14.0 + 1.3 * sin(lat * 5.0));
    float albedo = 1.0 - uBands * band;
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

    float s1 = smoothstep(0.08, 0.35, amount);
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
    vec3 onNight = mix(uPaper, uTint * 0.9, strength);
    vec3 col = mix(onPaper, onNight, uPolarity);
    // An uneven brushed edge just inside the outline.
    float edge = 0.06 + 0.08 * fbm(css * 0.08);
    float alpha = smoothstep(0.0, edge, dot(N, V));
    gl_FragColor = vec4(col, alpha);
  }
`;

export function createEngravedBody(shared: SharedUniforms, opts: EngravedBodyOptions): EngravedBody {
  const tint = hexToRgb(opts.tint);
  const own = {
    uSunPos: { value: new THREE.Vector3(0, 0, 0) },
    uTint: { value: new THREE.Vector3(tint[0], tint[1], tint[2]) },
    uBands: { value: opts.bands },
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
    }),
  );
  wash.renderOrder = 0;

  const lines = new THREE.Mesh(
    geometry,
    new THREE.ShaderMaterial({
      uniforms: { ...shared, ...own, uOffsetPx: { value: new THREE.Vector2(0, 0) } },
      vertexShader: VERTEX,
      fragmentShader: LINE_FRAGMENT,
      transparent: true,
    }),
  );
  lines.renderOrder = 1;

  const spinner = new THREE.Group();
  spinner.add(wash, lines);
  const group = new THREE.Group();
  group.add(spinner);

  return {
    group,
    uniforms: { uTint: own.uTint, uBands: own.uBands },
    setSpin(angle) {
      spinner.rotation.y = angle;
    },
  };
}
```

- [ ] **Step 2: Typecheck**

Run: `npm run typecheck`
Expected: no output, exit code 0.

- [ ] **Step 3: Commit**

```bash
git add src/render/engraved-body.ts
git commit -m "Engraved body: form-following hatching and hand-tinted wash

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 7: Engraved Sun

**Files:**
- Create: `src/render/engraved-sun.ts`

- [ ] **Step 1: Write `src/render/engraved-sun.ts`**

```ts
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
```

- [ ] **Step 2: Typecheck**

Run: `npm run typecheck`
Expected: no output, exit code 0.

- [ ] **Step 3: Commit**

```bash
git add src/render/engraved-sun.ts
git commit -m "Engraved Sun with rays and gold wash

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 8: Test scene and tuning panel

The scene:

- the Sun at the origin
- a large banded "Jupiter" at x = 8
- a small plain "moon" beside it, to judge how small bodies read

There are no orbit lines yet (Plan 3).

Three query parameters pin the view, so screenshots repeat exactly:

- `?view=far|mid|near`
- `?theme=parchment|night` (overrides storage, and is not saved)
- `?tune` opens the lil-gui panel

**Files:**
- Create: `src/tune.ts`
- Modify: `src/main.ts` (replace the stub)

- [ ] **Step 1: Write `src/tune.ts`**

```ts
import GUI from 'lil-gui';
import type { EngravedBody } from './render/engraved-body';
import type { SharedUniforms } from './render/uniforms';

/** Dev-only sliders for judging the look at the Phase 0 checkpoint. */
export function openTuningPanel(shared: SharedUniforms, bodies: Record<string, EngravedBody>): void {
  const gui = new GUI({ title: 'Engraving' });
  gui.add(shared.uLineSpacingPx, 'value', 2, 14, 0.1).name('line spacing (px)');
  gui.add(shared.uLineWidthPx, 'value', 0.4, 4, 0.05).name('line width (px)');
  gui.add(shared.uWashOpacity, 'value', 0, 1, 0.01).name('wash');
  gui.add(shared.uWashOffsetPx.value, 'x', -4, 4, 0.1).name('wash offset x');
  gui.add(shared.uWashOffsetPx.value, 'y', -4, 4, 0.1).name('wash offset y');
  for (const [name, body] of Object.entries(bodies)) {
    gui.add(body.uniforms.uBands, 'value', 0, 1, 0.01).name(`${name} bands`);
  }
}
```

- [ ] **Step 2: Replace `src/main.ts`**

```ts
import '@fontsource/old-standard-tt/400.css';
import '@fontsource/old-standard-tt/400-italic.css';
import '@fontsource/cinzel/500.css';
import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createEngravedBody } from './render/engraved-body';
import { createEngravedSun } from './render/engraved-sun';
import { mixPalette, type Palette } from './render/palette';
import { createPaper } from './render/paper';
import { paletteFor, readTheme, toggleLabel, toggled, writeTheme, type Theme } from './render/theme';
import { applyPalette, createSharedUniforms, setViewport } from './render/uniforms';

const canvas = document.querySelector<HTMLCanvasElement>('#plate');
const toggle = document.querySelector<HTMLButtonElement>('#theme-toggle');
if (!canvas || !toggle) throw new Error('index.html is missing #plate or #theme-toggle');

if (!canvas.getContext('webgl2')) {
  const plate = document.createElement('p');
  plate.className = 'no-webgl';
  plate.textContent = 'This orrery needs a browser that can draw WebGL 2. Try a recent Chrome, Firefox, Safari or Edge.';
  document.body.replaceChildren(plate);
  throw new Error('WebGL 2 unavailable');
}

const params = new URLSearchParams(location.search);
const pinnedTheme = params.get('theme');
let theme: Theme = pinnedTheme === 'parchment' || pinnedTheme === 'night' ? pinnedTheme : readTheme(localStorage);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, 1, 0.01, 1000);

const shared = createSharedUniforms(paletteFor(theme));
scene.add(createPaper(shared));

const sun = createEngravedSun(shared, 3.2);
scene.add(sun.mesh);

const jupiter = createEngravedBody(shared, { radius: 1.2, tint: '#c9935a', bands: 0.35 });
jupiter.group.position.set(8, 0, 0);
jupiter.group.rotation.z = THREE.MathUtils.degToRad(3);
scene.add(jupiter.group);

const moon = createEngravedBody(shared, { radius: 0.2, tint: '#a39e93', bands: 0 });
moon.group.position.set(8.6, 0.25, 2.4);
scene.add(moon.group);

const controls = new OrbitControls(camera, canvas);
controls.target.copy(jupiter.group.position);
controls.enableDamping = true;
controls.zoomSpeed = 1.2;
controls.minDistance = 1.7;
controls.maxDistance = 60;
controls.enablePan = false;

const VIEWS = {
  far: new THREE.Vector3(8, 18, 40),
  mid: new THREE.Vector3(10.5, 1.8, 5.5),
  near: new THREE.Vector3(9.1, 0.35, 1.45),
} as const;
const view = params.get('view');
const start = view === 'far' || view === 'mid' || view === 'near' ? VIEWS[view] : VIEWS.mid;
camera.position.copy(start);
controls.update();

/** Wider field of view up close makes near views feel monumental (spec §7). */
function updateFov(): void {
  const d = camera.position.distanceTo(controls.target);
  const t = THREE.MathUtils.smoothstep(Math.log(d), Math.log(controls.minDistance), Math.log(12));
  const fov = THREE.MathUtils.lerp(55, 35, t);
  if (Math.abs(camera.fov - fov) > 0.01) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
}

function resize(): void {
  const width = window.innerWidth;
  const height = window.innerHeight;
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  setViewport(shared, renderer);
}
window.addEventListener('resize', resize);
resize();

function setPageColours(p: Palette): void {
  const css = (c: readonly number[]) => `rgb(${c.map((v) => Math.round(v * 255)).join(' ')})`;
  document.documentElement.style.setProperty('--plate-paper', css(p.paper));
  document.documentElement.style.setProperty('--plate-ink', css(p.ink));
}

let fade: { from: Palette; to: Palette; start: number } | null = null;
const FADE_MS = 600;

function showTheme(next: Theme, animate: boolean): void {
  const target = paletteFor(next);
  if (animate && !reducedMotion.matches) {
    fade = { from: paletteFor(theme), to: target, start: performance.now() };
  } else {
    fade = null;
    applyPalette(shared, target);
    setPageColours(target);
  }
  theme = next;
  toggle!.textContent = toggleLabel(theme);
}

function switchTheme(): void {
  const next = toggled(theme);
  showTheme(next, true);
  if (!pinnedTheme) writeTheme(localStorage, next);
}

toggle.addEventListener('click', switchTheme);
window.addEventListener('keydown', (event) => {
  if (event.key === 't' || event.key === 'T') {
    event.preventDefault();
    switchTheme();
  }
});
showTheme(theme, false);

if (params.has('tune')) {
  const { openTuningPanel } = await import('./tune');
  openTuningPanel(shared, { jupiter, moon });
}

const clock = new THREE.Timer();
renderer.setAnimationLoop((now) => {
  clock.update(now);
  const elapsed = clock.getElapsed();
  if (fade) {
    const t = Math.min(1, (performance.now() - fade.start) / FADE_MS);
    const p = mixPalette(fade.from, fade.to, t);
    applyPalette(shared, p);
    setPageColours(p);
    if (t === 1) fade = null;
  }
  jupiter.setSpin(elapsed * 0.25);
  moon.setSpin(elapsed * 0.05);
  controls.update();
  updateFov();
  sun.face(camera);
  renderer.render(scene, camera);
});
```

- [ ] **Step 3: Check that `THREE.Timer` exists in r187**

Run: `grep -rn "class Timer" node_modules/three/src/core/ | head -3`
Expected: a match in `Timer.js`. If there is none, replace the two `clock` lines with
`const clock = new THREE.Clock();` and `const elapsed = clock.getElapsedTime();`,
and delete `clock.update(now);`.

- [ ] **Step 4: Typecheck, run tests and build**

Run: `npm run build && npm test`
Expected: the build succeeds, and Vitest passes 15 tests.

- [ ] **Step 5: Commit**

```bash
git add src/main.ts src/tune.ts
git commit -m "Phase 0 test scene: engraved Sun, banded planet and moon, theme toggle, tuning panel

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 9: Check in the browser, then hold for Thomas's approval

**Files:** none (checks only)

- [ ] **Step 1: Start the dev server in the browser preview**

Start the `orrery` configuration from `.claude/launch.json` (browser pane
`preview_start` with name `orrery`), then open `http://localhost:5180/orrery/`.
Set the viewport explicitly to 1280×800: a hidden pane reports a width of 0.

- [ ] **Step 2: Check for shader or console errors**

Read the console messages. Expected: no errors, and no `THREE.WebGLProgram: Shader
Error`. If a shader fails, the console names the line: fix it in the file the shader
string lives in, then re-run `npm run typecheck`.

- [ ] **Step 3: Take the six checkpoint screenshots**

Visit each of these URLs and screenshot it:

- `/orrery/?view=far&theme=parchment`
- `/orrery/?view=mid&theme=parchment`
- `/orrery/?view=near&theme=parchment`
- `/orrery/?view=far&theme=night`
- `/orrery/?view=mid&theme=night`
- `/orrery/?view=near&theme=night`

Check each against this list:
- The gap between hatch lines looks the same in near, mid and far (about 5 CSS px).
- Hatch lines curve around the sphere (latitude circles), and do not run straight
  across the screen.
- On parchment, the lit side is mostly bare tinted paper and the night side is
  densely cross-hatched. On night, the lit side carries dense pale lines and the
  night side is bare dark ground.
- The wash sits slightly offset from the outline, with an uneven edge.
- The Sun shows alternating long and short rays and a double ring, with gold inside.
- No seam line runs down the planet. Turn the view around Jupiter to see all sides.

- [ ] **Step 4: Check that zooming has no popping**

On `/orrery/?view=mid&theme=parchment`, scroll slowly from the nearest to the
farthest distance. Expected: lines fade in and out between densities, and the
pattern never jumps or flickers. Repeat in night.

- [ ] **Step 5: Fix what failed**

For each failed check, fix it in the shader that owns it: hatching in
`engraved-body.ts`, rays in `engraved-sun.ts`, grain in `paper.ts`. Repeat Steps
2–4, then commit:

```bash
git add src
git commit -m "Phase 0: engraving fixes from the browser check

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

- [ ] **Step 6: Checkpoint: send the screenshots to Thomas and stop**

Send the six screenshots to Thomas, and point him to `?tune` to try the sliders
himself. Ask whether the look is approved, or what to change. **Do not start
Plan 2 until he approves.** Record the slider values he settles on as the new
defaults in `createSharedUniforms` and `PARCHMENT`/`NIGHT`, then commit.
