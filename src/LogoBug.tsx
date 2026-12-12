import React, { useEffect, useState } from "react";
import { AbsoluteFill, Img, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { Face } from "./Face";
import { layoutLine, loadFonts } from "./fonts";
import { Particles } from "./Particles";
import { Title, TitleLayout } from "./Title";
import {
  LOGO_CX,
  LOGO_CY,
  LOGO_LEFT,
  LOGO_PX,
  LOGO_TOP,
  SIZE,
  T,
  bump,
  easeInOutCubic,
  lin,
  mix,
  ramp,
} from "./timing";

export const CHROMA = "#00FF00";
const SIDE = staticFile("logo_side.png");
const LAYERS = 30;

const useTitleLayout = (): TitleLayout | null => {
  const [handle] = useState(() => delayRender("Loading fonts"));
  const [layout, setLayout] = useState<TitleLayout | null>(null);
  useEffect(() => {
    loadFonts()
      .then(() => {
        // Fit the main line inside a safe width
        const MAX_W = 860;
        let size = 60;
        let title = layoutLine("DOUBLE ES LEGACY", 800, size, size * 0.06, SIZE / 2);
        if (title.width > MAX_W) {
          size = (size * MAX_W) / title.width;
          title = layoutLine("DOUBLE ES LEGACY", 800, size, size * 0.06, SIZE / 2);
        }
        const subSize = 44;
        const sub = layoutLine("STUDIO", 800, subSize, subSize * 0.55, SIZE / 2);
        setLayout({ title: title.letters, titleSize: size, sub: sub.letters, subSize, subWidth: sub.width });
        continueRender(handle);
      })
      .catch((e) => {
        console.error(e);
      });
  }, [handle]);
  return layout;
};

export const LogoBug: React.FC = () => {
  const f = useCurrentFrame();
  const layout = useTitleLayout();

  // ---- 3D spin 2–4 s
  const spinX = lin(f, T.spinStart, T.spinEnd);
  const angle = 360 * easeInOutCubic(spinX);
  const rad = (angle * Math.PI) / 180;
  const spinning = spinX > 0 && spinX < 1;

  // ---- floating 4–8 s (one full, zero-velocity-matched cycle)
  const floatEnv = ramp(f, T.spinEnd, T.spinEnd + 50) * (1 - ramp(f, T.holdEnd - 30, T.holdEnd + 8));
  const ph = ((f - T.spinEnd) / (T.holdEnd - T.spinEnd)) * Math.PI * 2;
  const floatY = -7 * Math.sin(ph) * floatEnv;
  const tiltY = 5 * Math.sin(ph + 0.6) * floatEnv;
  const tiltX = 3 * Math.sin(ph * 2) * floatEnv;

  // ---- extrusion depth (px): grows for the spin, thinner while holding, gone for (dis)assembly
  const depth =
    mix(0, 30, ramp(f, T.spinStart - 12, T.spinStart + 10)) * (1 - ramp(f, T.spinEnd - 10, T.spinEnd + 30) * 0.55) * (1 - ramp(f, T.holdEnd - 6, T.holdEnd + 10));
  const showDepth = depth > 0.25;

  // ---- lighting
  const bevelIn = ramp(f, T.scanEnd, T.spinStart + 6);
  const bevel = bevelIn * mix(0.85, 0.4, ramp(f, T.spinEnd - 10, T.spinEnd + 40)) * (1 - ramp(f, T.holdEnd, T.dissStart + 10));
  const pulse = (bump(f, 290, 370) + bump(f, 400, 480)) * 0.6;

  // light sweeps: tied to the rotation while spinning, then two elegant passes
  let sweepX: number | null = null;
  let sweepOpacity = 0;
  if (spinning) {
    sweepX = 500 - 1000 * Math.sin(rad);
    sweepOpacity = 0.75 * Math.min(1, Math.abs(Math.sin(rad)) * 2.5);
  } else {
    for (const [a, b] of [
      [244, 296],
      [366, 418],
    ]) {
      if (f >= a && f <= b) {
        sweepX = mix(-450, 1450, easeInOutCubic(lin(f, a, b)));
        sweepOpacity = 0.8;
      }
    }
  }

  const backVisible = spinning && Math.cos(rad) < 0.15;

  return (
    <AbsoluteFill style={{ backgroundColor: CHROMA }}>
      {/* 3D logo stage */}
      <div style={{ position: "absolute", inset: 0, perspective: 2400, perspectiveOrigin: `${LOGO_CX}px ${LOGO_CY}px` }}>
        <div
          style={{
            position: "absolute",
            left: LOGO_LEFT,
            top: LOGO_TOP,
            width: LOGO_PX,
            height: LOGO_PX,
            transformStyle: "preserve-3d",
            transform: `translateY(${floatY}px) translateZ(${depth / 2}px) rotateX(${tiltX}deg) rotateY(${angle + tiltY}deg) translateZ(${-depth / 2}px)`,
          }}
        >
          {showDepth &&
            Array.from({ length: LAYERS }).map((_, i) => {
              const z = -((i + 0.5) / LAYERS) * depth;
              // alternating slight brightness gives a brushed-metal edge
              const shade = 0.75 + 0.25 * Math.cos((i / LAYERS) * Math.PI);
              return (
                <Img
                  key={i}
                  src={SIDE}
                  style={{
                    position: "absolute",
                    left: 0,
                    top: 0,
                    width: LOGO_PX,
                    height: LOGO_PX,
                    transform: `translateZ(${z}px)`,
                    filter: `brightness(${shade})`,
                  }}
                />
              );
            })}
          {showDepth && backVisible && (
            <div style={{ position: "absolute", inset: 0, transform: `translateZ(${-depth}px)` }}>
              {/* rear of the solid: seen from behind it is naturally mirrored, matching the extrusion */}
              <Face frame={f} bevel={bevel} pulse={0} sweepX={sweepX} sweepOpacity={sweepOpacity} idPrefix="back" back />
            </div>
          )}
          <div style={{ position: "absolute", inset: 0, transform: "translateZ(0.5px)", backfaceVisibility: "hidden" }}>
            <Face frame={f} bevel={bevel} pulse={pulse} sweepX={sweepX} sweepOpacity={sweepOpacity} idPrefix="front" />
          </div>
        </div>
      </div>

      {/* energy particles (2D, additive among themselves only) */}
      <Particles frame={f} />

      {/* brand name */}
      {layout && <Title frame={f} layout={layout} />}
    </AbsoluteFill>
  );
};

