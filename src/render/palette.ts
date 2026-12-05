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
