import React, { useLayoutEffect, useRef } from "react";
import data from "./data.json";
import { DURATION, LOGO_CX, LOGO_CY, LOGO_LEFT, LOGO_TOP, SIZE, T, U, ramp, tScan, tileDissolveAt } from "./timing";

const parts = data.particles as [number, number, number, number, number][];
const GRID = data.grid as number;
const TS = 1000 / GRID;

const COL = ["40,205,255", "255,60,175", "225,242,255"];

type P = {
  px: number;
  py: number;
  r0: number;
  th0: number;
  col: number;
  arrive: number;
  travel: number;
  release: number;
  kTh: number;
  kR: number;
};

const prepared: P[] = parts.filter((_, i) => i % 2 === 0).map(([x, y, col, r1, r2]) => {
  const px = LOGO_LEFT + x * U;
  const py = LOGO_TOP + y * U;
  const dx = px - LOGO_CX;
  const dy = py - LOGO_CY;
  // tile this particle belongs to -> same dissolve moment as the artwork
  const tcx = (Math.floor(x / TS) + 0.5) * TS;
  const tcy = (Math.floor(y / TS) + 0.5) * TS;
  return {
    px,
    py,
    r0: Math.hypot(dx, dy),
    th0: Math.atan2(dy, dx),
    col,
    arrive: tScan(y) - 3 + r1 * 6,
    travel: 40 + r2 * 14,
    release: tileDissolveAt(tcx, tcy, 0.5) - 3 + r1 * 7,
    kTh: 0.00016 + 0.00014 * r2,
    kR: 0.022 + 0.03 * r1,
  };
});

/** Spiral path: tau = frames away from the rest position, dir = rotation sign */
const spiral = (p: P, tau: number, dir: number): [number, number] => {
  const t2 = tau * tau;
  const th = p.th0 + dir * p.kTh * t2;
  let r = p.r0 + p.kR * t2;
  // soft limit keeps every trail inside the safe area of the frame
  if (r > R_SOFT) r = R_SOFT + (R_MAX - R_SOFT) * Math.tanh((r - R_SOFT) / (R_MAX - R_SOFT));
  return [LOGO_CX + Math.cos(th) * r, LOGO_CY + Math.sin(th) * r];
};

const R_SOFT = 320;
const R_MAX = 365;

const TRAIL = [0, 1.5, 3, 4.5, 6];

const drawAt = (ctx: CanvasRenderingContext2D, t: number) => {
  for (const p of prepared) {
    let alpha = 0;
    let tau = 0;
    let dir = 1;
    let sign = 1;
    // assembly: spiral inward, arriving as the scan reveals the artwork
    const ta = p.arrive - t;
    if (ta > 0 && ta < p.travel) {
      tau = ta;
      dir = -1;
      sign = 1; // trail points back toward larger tau (where it came from)
      alpha = ramp(p.travel - ta, 0, 16) * ramp(ta, 0, 5);
    }
    // disassembly: released when its tile dissolves, spiral outward
    const td = t - p.release;
    if (td > 0 && td < T.partLife) {
      tau = td;
      dir = 1;
      sign = -1; // trail toward smaller tau
      alpha = Math.pow(1 - td / T.partLife, 1.3) * ramp(td, 0, 2);
    }
    if (alpha <= 0.003) continue;
    const pts = TRAIL.map((o) => spiral(p, Math.max(0, tau + sign * o), dir));
    const c = COL[p.col];
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.strokeStyle = `rgba(${c},${(alpha * 0.16).toFixed(3)})`;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.strokeStyle = `rgba(${c},${Math.min(1, alpha).toFixed(3)})`;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // bright head
    ctx.fillStyle = `rgba(255,255,255,${(alpha * 0.85).toFixed(3)})`;
    ctx.fillRect(pts[0][0] - 1.1, pts[0][1] - 1.1, 2.2, 2.2);
  }
};

export const Particles: React.FC<{ frame: number }> = ({ frame }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext("2d")!;
    ctx.clearRect(0, 0, SIZE, SIZE);
    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    // draw this loop plus the wrapped neighbours so energy flows across the loop point
    drawAt(ctx, frame);
    drawAt(ctx, frame + DURATION);
    drawAt(ctx, frame - DURATION);
  }, [frame]);
  return <canvas ref={ref} width={SIZE} height={SIZE} style={{ position: "absolute", left: 0, top: 0, width: SIZE, height: SIZE }} />;
};
