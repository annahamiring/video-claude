import { staticFile } from "remotion";

export const FONT = "OrbitronBug";

let promise: Promise<void> | null = null;

export const loadFonts = () => {
  if (!promise) {
    const faces = [
      new FontFace(FONT, `url(${staticFile("fonts/orbitron-latin-600-normal.woff2")}) format("woff2")`, { weight: "600" }),
      new FontFace(FONT, `url(${staticFile("fonts/orbitron-latin-800-normal.woff2")}) format("woff2")`, { weight: "800" }),
    ];
    promise = Promise.all(
      faces.map((f) =>
        f.load().then((loaded) => {
          document.fonts.add(loaded);
        })
      )
    ).then(() => undefined);
  }
  return promise;
};

export type LetterLayout = { ch: string; x: number; w: number }[];

/** Measure glyph advances with the loaded font, return per-letter x positions centred on cx. */
export const layoutLine = (
  text: string,
  weight: number,
  size: number,
  tracking: number,
  cx: number
): { letters: LetterLayout; width: number } => {
  const ctx = document.createElement("canvas").getContext("2d")!;
  ctx.font = `${weight} ${size}px ${FONT}`;
  const adv = [...text].map((c) => ctx.measureText(c).width);
  const width = adv.reduce((a, b) => a + b, 0) + tracking * (text.length - 1);
  let x = cx - width / 2;
  const letters = [...text].map((ch, i) => {
    const l = { ch, x, w: adv[i] };
    x += adv[i] + tracking;
    return l;
  });
  return { letters, width };
};
