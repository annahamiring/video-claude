// Global composition constants and timeline (60 fps, 600 frames = 10 s)
export const FPS = 60;
export const DURATION = 600;
export const SIZE = 1080;

// Logo placement (px). The logo artwork is a 1000-unit square internally.
export const LOGO_PX = 620;
export const LOGO_CX = 540;
export const LOGO_CY = 432;
export const LOGO_LEFT = LOGO_CX - LOGO_PX / 2;
export const LOGO_TOP = LOGO_CY - LOGO_PX / 2;
export const U = LOGO_PX / 1000; // px per logo unit

// Text placement
export const TITLE_BASELINE = 848;
export const SUB_BASELINE = 926;

export const T = {
  // 0–2 s  assembly
  traceStart: 6,
  scanStart: 28,
  scanEnd: 92,
  linesOut: [100, 124] as const,
  // 2–4 s  3D spin
  spinStart: 120,
  spinEnd: 240,
  // 4–8 s  hold
  textIn: 250,
  holdEnd: 480,
  // 8–10 s disassembly
  dissStart: 492,
  dissSpan: 52,
  partLife: 46,
};

export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const lin = (f: number, a: number, b: number) => clamp01((f - a) / (b - a));
export const smooth = (x: number) => x * x * (3 - 2 * x);
export const ramp = (f: number, a: number, b: number) => smooth(lin(f, a, b));
export const easeInOutCubic = (x: number) =>
  x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
export const easeOutCubic = (x: number) => 1 - Math.pow(1 - x, 3);
export const easeInOutSine = (x: number) => -(Math.cos(Math.PI * x) - 1) / 2;
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** smooth 0→1→0 bump between a and b */
export const bump = (f: number, a: number, b: number) => {
  const x = lin(f, a, b);
  return Math.sin(Math.PI * x);
};

/** Deterministic hash → [0,1) */
export const hash = (a: number, b = 0) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453123;
  return s - Math.floor(s);
};

/** Frame when the holographic scan line passes logo-unit height y */
export const tScan = (y: number) => T.scanStart + ((y + 40) / 1080) * (T.scanEnd - T.scanStart);

/** Clockwise "radar" sweep parameter, 0 at 12 o'clock, for logo-unit coords */
export const radar = (x: number, y: number) => {
  let a = Math.atan2(y - 500, x - 500) + Math.PI / 2;
  if (a < 0) a += Math.PI * 2;
  return a / (Math.PI * 2);
};

export const tileSolidAt = (cy: number, r: number) => tScan(cy) + 7 + r * 16;
export const tileDissolveAt = (cx: number, cy: number, r: number) =>
  T.dissStart + radar(cx, cy) * T.dissSpan + r * 8;
