import React from "react";
import { FONT, LetterLayout } from "./fonts";
import { SIZE, SUB_BASELINE, T, TITLE_BASELINE, bump, easeOutCubic, lin, ramp } from "./timing";

export type TitleLayout = {
  title: LetterLayout;
  titleSize: number;
  sub: LetterLayout;
  subSize: number;
  subWidth: number;
};

const OUTLINE = "#140a2a";
const STREAK = ["#4fdcff", "#ff4fb6"];

type LetterProps = {
  ch: string;
  x: number;
  w: number;
  baseline: number;
  size: number;
  weight: number;
  fill: string;
  sheenFill: string;
  sheen: number;
  appear: number; // 0..1
  flash: number; // 0..1 white flash
  gone: number; // 0..1 disassembly
  idx: number;
};

const Letter: React.FC<LetterProps> = ({ ch, x, w, baseline, size, weight, fill, sheenFill, sheen, appear, flash, gone, idx }) => {
  if (ch === " " || appear <= 0.001 || gone >= 0.999) return null;
  const cx = x + w / 2;
  const cy = baseline - size * 0.36;
  const dy = (1 - easeOutCubic(appear)) * 16;
  const g = gone;
  // keep streaks inside the right-hand safe margin
  const room = Math.max(20, Math.min(150, 1000 - (x + w * 3.6 * 0.5 + w / 2)));
  const dx = g * g * room;
  const sx = 1 + g * 2.6;
  const sy = 1 - g * 0.7;
  const opacity = appear * (1 - g);
  const transform = `translate(${cx + dx} ${cy + dy}) scale(${sx} ${sy}) translate(${-cx} ${-cy})`;
  const common = {
    x,
    y: baseline,
    fontFamily: FONT,
    fontWeight: weight,
    fontSize: size,
  } as const;
  const streakCol = STREAK[idx % 2];
  return (
    <g opacity={opacity}>
      {g > 0 && (
        <rect x={cx} y={cy - 2} width={Math.max(0, Math.min(40 + g * 220, 1010 - cx))} height={4} rx={2} fill={streakCol} opacity={Math.sin(Math.PI * g) * 0.9} />
      )}
      <g transform={transform}>
        <text {...common} fill={g > 0.05 ? streakCol : fill} stroke={OUTLINE} strokeWidth={size * 0.1} strokeLinejoin="round" paintOrder="stroke">
          {ch}
        </text>
        {sheen > 0.001 && (
          <text {...common} fill={sheenFill} opacity={sheen}>
            {ch}
          </text>
        )}
        {flash > 0.001 && (
          <text {...common} fill="#ffffff" opacity={flash}>
            {ch}
          </text>
        )}
      </g>
    </g>
  );
};

export const Title: React.FC<{ frame: number; layout: TitleLayout }> = ({ frame: f, layout }) => {
  const { title, titleSize, sub, subSize, subWidth } = layout;
  if (f < T.textIn - 2 || f > T.holdEnd + 60) return null;

  const n = title.length;
  const mid = (n - 1) / 2;
  const sheenX = (a: number, b: number) => -300 + easeOutCubic(lin(f, a, b)) * (SIZE + 600);
  const sweep1 = f < 360 ? sheenX(300, 350) : sheenX(420, 470);
  const sheenOn = Math.max(bump(f, 300, 350), bump(f, 420, 470));

  const titleTop = TITLE_BASELINE - titleSize * 0.78;
  const subTop = SUB_BASELINE - subSize * 0.78;

  // decorative rules flanking "STUDIO"
  const ruleIn = ramp(f, T.textIn + 36, T.textIn + 66);
  const ruleOut = ramp(f, T.holdEnd + 18, T.holdEnd + 40);
  const ruleY = SUB_BASELINE - subSize * 0.36;
  const gap = 26;
  const ruleLen = 130 * ruleIn;
  const subL = SIZE / 2 - subWidth / 2 - gap;
  const subR = SIZE / 2 + subWidth / 2 + gap;

  return (
    <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} style={{ position: "absolute", left: 0, top: 0 }}>
      <defs>
        <linearGradient id="chrome" x1="0" y1={titleTop} x2="0" y2={TITLE_BASELINE} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.44" stopColor="#e9eff5" />
          <stop offset="0.52" stopColor="#a9b6c3" />
          <stop offset="0.66" stopColor="#dfe7ee" />
          <stop offset="1" stopColor="#ffffff" />
        </linearGradient>
        <linearGradient id="brand" x1={SIZE / 2 - subWidth / 2} y1="0" x2={SIZE / 2 + subWidth / 2} y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#22cdf7" />
          <stop offset="1" stopColor="#ea3aa6" />
        </linearGradient>
        <linearGradient id="brandV" x1="0" y1={subTop} x2="0" y2={SUB_BASELINE} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.45" />
          <stop offset="0.5" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="sheen" x1={sweep1 - 120} y1="0" x2={sweep1 + 120} y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#ffffff" stopOpacity="0.95" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="ruleL" x1={subL - 150} y1="0" x2={subL} y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#1cc6f2" stopOpacity="0" />
          <stop offset="1" stopColor="#1cc6f2" />
        </linearGradient>
        <linearGradient id="ruleR" x1={subR} y1="0" x2={subR + 150} y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#e0359c" />
          <stop offset="1" stopColor="#e0359c" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* main title: DOUBLE ES LEGACY */}
      {title.map((l, i) => {
        const start = T.textIn + (Math.abs(i - mid) / mid) * 24;
        const appear = ramp(f, start, start + 16);
        const flash = bump(f, start + 2, start + 22) * 0.9;
        const gStart = T.holdEnd + 2 + i * 1.7;
        const gone = easeOutCubic(lin(f, gStart, gStart + 18));
        return (
          <Letter key={`t${i}`} idx={i} ch={l.ch} x={l.x} w={l.w} baseline={TITLE_BASELINE} size={titleSize} weight={800} fill="url(#chrome)" sheenFill="url(#sheen)" sheen={sheenOn} appear={appear} flash={flash} gone={gone} />
        );
      })}

      {/* rules */}
      {ruleLen > 0.5 && ruleOut < 1 && (
        <g opacity={1 - ruleOut}>
          <rect x={subL - ruleLen} y={ruleY - 2} width={ruleLen} height={4} fill="url(#ruleL)" />
          <rect x={subR} y={ruleY - 2} width={ruleLen} height={4} fill="url(#ruleR)" />
        </g>
      )}

      {/* STUDIO */}
      {sub.map((l, i) => {
        const start = T.textIn + 34 + i * 3;
        const appear = ramp(f, start, start + 16);
        const flash = bump(f, start + 2, start + 20) * 0.8;
        const gStart = T.holdEnd + 14 + i * 2.2;
        const gone = easeOutCubic(lin(f, gStart, gStart + 18));
        return (
          <g key={`s${i}`}>
            <Letter idx={i} ch={l.ch} x={l.x} w={l.w} baseline={SUB_BASELINE} size={subSize} weight={800} fill="url(#brand)" sheenFill="url(#sheen)" sheen={sheenOn} appear={appear} flash={flash} gone={gone} />
            {appear > 0.001 && gone < 0.05 && (
              <text x={l.x} y={SUB_BASELINE} fontFamily={FONT} fontWeight={800} fontSize={subSize} fill="url(#brandV)" opacity={appear}>
                {l.ch}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
};
