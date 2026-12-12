import React from "react";
import { staticFile } from "remotion";
import data from "./data.json";
import {
  T,
  bump,
  clamp01,
  easeInOutCubic,
  hash,
  lin,
  mix,
  ramp,
  tScan,
  tileDissolveAt,
  tileSolidAt,
} from "./timing";

type PathD = { d: string; len: number; cx: number; cy: number };
const paths = data.paths as { cyan: PathD[]; magenta: PathD[]; text: PathD[] };
const tiles = data.tiles as [number, number, number, number, number][];
const GRID = data.grid as number;
const TS = 1000 / GRID;

const LOGO = staticFile("logo.png");
const MASK_FULL = staticFile("mask_full.png");
const BEVEL_L = staticFile("bevel_light.png");
const BEVEL_D = staticFile("bevel_dark.png");

const ENERGY = ["#62e3ff", "#ff52bd", "#eaf8ff"];
const TILE_COL = ["#3fd6ff", "#ff4ab4", "#dff4ff"];

/** Per-tile state: solid opacity, hologram opacity, outline flash */
const tileState = (f: number, t: (typeof tiles)[number], i: number) => {
  const [ix, iy, , , r] = t;
  const cx = (ix + 0.5) * TS;
  const cy = (iy + 0.5) * TS;
  const scanAt = tScan(iy * TS);
  const solidAt = tileSolidAt(cy, r);
  const dissAt = tileDissolveAt(cx, cy, r);

  // ---- assembly
  let solid = ramp(f, solidAt, solidAt + 6);
  let holo = ramp(f, scanAt, scanAt + 4) * (1 - solid);
  // digital flicker while in hologram state
  if (f >= scanAt && f < solidAt && hash(i, Math.floor(f / 3)) > 0.8) solid = 1;
  let flash = bump(f, solidAt - 2, solidAt + 12);

  // ---- disassembly (mirror of assembly)
  if (f > dissAt - 14) {
    const gone = ramp(f, dissAt, dissAt + 5);
    if (f < dissAt && hash(i + 999, Math.floor(f / 3)) > 0.7) solid = 0;
    solid *= 1 - gone;
    holo = Math.max(holo, bump(f, dissAt - 6, dissAt + 12) * 0.9);
    flash = Math.max(flash, bump(f, dissAt - 6, dissAt + 10));
  }
  return { solid, holo, flash, x: ix * TS, y: iy * TS };
};

type Props = {
  frame: number;
  /** bevel strength 0..1 */
  bevel: number;
  /** extra glow pulse 0..1 */
  pulse: number;
  /** light sweep band centre in logo units (null = none) and its opacity */
  sweepX: number | null;
  sweepOpacity: number;
  idPrefix: string;
  /** if true this is the (simple) back face of the 3D object */
  back?: boolean;
};

export const Face: React.FC<Props> = ({ frame: f, bevel, pulse, sweepX, sweepOpacity, idPrefix, back }) => {
  const id = (s: string) => `${idPrefix}-${s}`;
  const states = back ? [] : tiles.map((t, i) => tileState(f, t, i));
  const allSolid = back || (f > T.scanEnd + 30 && f < T.dissStart - 16);

  // ---- energy-line tracing (assembly) & retraction (disassembly)
  const traceP = (start: number, dur: number) => easeInOutCubic(lin(f, start, start + dur));
  const lineAlphaA = ramp(f, T.traceStart, T.traceStart + 6) * (1 - ramp(f, T.linesOut[0], T.linesOut[1]));
  const lineAlphaD = ramp(f, T.holdEnd + 2, T.holdEnd + 12) * (1 - ramp(f, T.dissStart + T.dissSpan - 4, T.dissStart + T.dissSpan + 10));
  const assembling = f < 140;

  const strokeFor = (p: PathD, kind: number, idx: number) => {
    let start: number;
    let dur: number;
    let reverse = false;
    if (kind === 0) {
      start = T.traceStart;
      dur = 62;
    } else if (kind === 1) {
      start = T.traceStart + 4;
      dur = 66;
      reverse = true;
    } else {
      start = 24 + idx * 2.2;
      dur = 30;
    }
    let prog: number;
    let alpha: number;
    if (assembling) {
      prog = traceP(start, dur);
      alpha = lineAlphaA;
    } else {
      // retract along the radar sweep
      const s0 = T.dissStart + (kind === 2 ? 6 : 0);
      prog = 1 - easeInOutCubic(lin(f, s0, s0 + T.dissSpan - 4));
      alpha = lineAlphaD;
      reverse = !reverse;
    }
    if (alpha <= 0.001 || prog <= 0.0005) return null;
    const L = p.len;
    const off = reverse ? -L * (1 - prog) : L * (1 - prog);
    const headLen = Math.min(90, L * 0.25);
    // head sits at the drawing front
    const front = reverse ? L * (1 - prog) : L * prog;
    const headOff = -(front - headLen);
    const showHead = prog > 0.001 && prog < 0.999;
    return (
      <g key={`${kind}-${idx}`} opacity={alpha}>
        <path d={p.d} fill="none" stroke={ENERGY[kind]} strokeWidth={kind === 2 ? 2.4 : 3.4} strokeDasharray={`${L} ${L}`} strokeDashoffset={off} strokeLinejoin="round" />
        {showHead && (
          <path
            d={p.d}
            fill="none"
            stroke="#ffffff"
            strokeWidth={kind === 2 ? 3.5 : 5.5}
            strokeLinecap="round"
            strokeDasharray={`${headLen} ${L * 2}`}
            strokeDashoffset={reverse ? -front : headOff}
          />
        )}
      </g>
    );
  };

  const lines = !back && (lineAlphaA > 0 || lineAlphaD > 0) && (
    <g filter={`url(#${id("glow")})`}>
      {paths.cyan.map((p, i) => strokeFor(p, 0, i))}
      {paths.magenta.map((p, i) => strokeFor(p, 1, i))}
      {paths.text.map((p, i) => strokeFor(p, 2, i))}
    </g>
  );

  // ---- energy pulses travelling along the outline during the hold
  const pulseComet = (p: PathD, start: number, dur: number, reverse: boolean, colour: string, key: string) => {
    const x = lin(f, start, start + dur);
    if (x <= 0 || x >= 1) return null;
    const L = p.len;
    const len = 150;
    const pos = easeInOutCubic(x) * (L + len);
    const a = Math.sin(Math.PI * x);
    const off = reverse ? -(L - pos) : -(pos - len);
    return (
      <g key={key} opacity={a}>
        <path d={p.d} fill="none" stroke={colour} strokeWidth={7} strokeLinecap="round" strokeDasharray={`${len} ${L * 2}`} strokeDashoffset={off} opacity={0.55} />
        <path d={p.d} fill="none" stroke="#ffffff" strokeWidth={3} strokeLinecap="round" strokeDasharray={`${len * 0.7} ${L * 2}`} strokeDashoffset={off - len * 0.15} />
      </g>
    );
  };
  const pulses = !back && (
    <g filter={`url(#${id("glow")})`}>
      {[290, 400].flatMap((s, k) => [
        ...paths.cyan.map((p, i) => pulseComet(p, s, 72, false, ENERGY[0], `pc${k}${i}`)),
        ...paths.magenta.map((p, i) => pulseComet(p, s + 6, 80, true, ENERGY[1], `pm${k}${i}`)),
      ])}
    </g>
  );

  // ---- holographic scan bar (assembly)
  const scanX = lin(f, T.scanStart, T.scanEnd);
  const scanY = -40 + scanX * 1080;
  const scanVis = !back && scanX > 0 && scanX < 1;

  const sheen = sweepX !== null && sweepOpacity > 0.001;
  const holoShift = (f * 0.6) % 8;

  return (
    <svg viewBox="0 0 1000 1000" width="100%" height="100%" style={{ position: "absolute", inset: 0, overflow: "visible" }}>
      <defs>
        <filter id={id("glow")} x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="3.2" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <mask id={id("logo")} maskUnits="userSpaceOnUse" x="0" y="0" width="1000" height="1000">
          <image href={MASK_FULL} width="1000" height="1000" />
        </mask>
        {!allSolid && (
          <>
            <mask id={id("solid")} maskUnits="userSpaceOnUse" x="0" y="0" width="1000" height="1000">
              {states.map((s, i) => (s.solid > 0.001 ? <rect key={i} x={s.x - 0.5} y={s.y - 0.5} width={TS + 1} height={TS + 1} fill="#fff" opacity={s.solid} /> : null))}
            </mask>
            <mask id={id("holo")} maskUnits="userSpaceOnUse" x="0" y="0" width="1000" height="1000">
              {states.map((s, i) => (s.holo > 0.001 ? <rect key={i} x={s.x - 0.5} y={s.y - 0.5} width={TS + 1} height={TS + 1} fill="#fff" opacity={s.holo} /> : null))}
            </mask>
          </>
        )}
        <pattern id={id("scanlines")} width="1000" height="8" patternUnits="userSpaceOnUse" patternTransform={`translate(0 ${holoShift})`}>
          <rect width="1000" height="3" fill="#ffffff" />
        </pattern>
        <linearGradient id={id("holoGrad")} x1="0" y1="0" x2="1000" y2="1000" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#38d8ff" />
          <stop offset="1" stopColor="#ff3fae" />
        </linearGradient>
        <linearGradient id={id("band")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.42" stopColor="#fff" stopOpacity="0.35" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.9" />
          <stop offset="0.58" stopColor="#fff" stopOpacity="0.35" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={id("scanbar")} x1="0" y1="0" x2="1000" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#bff3ff" stopOpacity="0" />
          <stop offset="0.15" stopColor="#bff3ff" stopOpacity="1" />
          <stop offset="0.5" stopColor="#ffffff" stopOpacity="1" />
          <stop offset="0.85" stopColor="#ffc6ea" stopOpacity="1" />
          <stop offset="1" stopColor="#ffc6ea" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={id("scantrail")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5fe0ff" stopOpacity="0" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0.55" />
        </linearGradient>
      </defs>

      {/* hologram state (translucent, scanlined) */}
      {!allSolid && (
        <g mask={`url(#${id("holo")})`}>
          <image href={LOGO} width="1000" height="1000" opacity={0.8} />
          <g mask={`url(#${id("logo")})`}>
            <rect width="1000" height="1000" fill={`url(#${id("holoGrad")})`} opacity={0.25} />
            <rect width="1000" height="1000" fill={`url(#${id("scanlines")})`} opacity={0.45} />
          </g>
        </g>
      )}

      {/* the original logo artwork + metallic bevel lighting */}
      <g mask={allSolid ? undefined : `url(#${id("solid")})`}>
        <image href={LOGO} width="1000" height="1000" />
        {bevel > 0.001 && <image href={BEVEL_D} width="1000" height="1000" opacity={clamp01(bevel * 0.6)} />}
        {bevel + pulse > 0.001 && <image href={BEVEL_L} width="1000" height="1000" opacity={clamp01(bevel + pulse * 0.5)} />}
        {sheen && (
          <g mask={`url(#${id("logo")})`}>
            <rect x={(sweepX as number) - 170} y={-400} width={340} height={1800} fill={`url(#${id("band")})`} opacity={sweepOpacity} transform="rotate(22 500 500)" />
          </g>
        )}
      </g>

      {/* construction cell outlines */}
      {!allSolid && (
        <g>
          {states.map((s, i) => {
            const t = tiles[i];
            if (s.flash < 0.02 || t[2] < 0.08) return null;
            return (
              <rect key={i} x={s.x + 2} y={s.y + 2} width={TS - 4} height={TS - 4} fill="none" stroke={TILE_COL[t[3]]} strokeWidth={1.6} opacity={s.flash * mix(0.5, 1, t[2])} />
            );
          })}
        </g>
      )}

      {scanVis && (
        <g>
          <g mask={`url(#${id("logo")})`}>
            <rect x={0} y={scanY - 70} width={1000} height={70} fill={`url(#${id("scantrail")})`} />
          </g>
          <rect x={0} y={scanY - 2} width={1000} height={4} fill={`url(#${id("scanbar")})`} opacity={bump(f, T.scanStart - 2, T.scanEnd + 2) * 0.6 + 0.4} />
        </g>
      )}

      {lines}
      {pulses}
    </svg>
  );
};

