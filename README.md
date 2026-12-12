# Double Es Legacy Studio — Animated Logo Bug (Remotion)

Final render: `out/Double_ES_Legacy_Studio_Animated_Logo_Bug.mp4`
1080×1080 · 60 fps · 10 s (600 frames) · H.264 High, yuv420p, BT.709 · no audio · flat #00FF00 background · seamless loop.

## Timeline
| Time | Frames | Action |
|------|--------|--------|
| 0–2 s | 0–119 | Cyan/magenta energy lines trace the logo outlines, energy particles spiral in, a holographic scan bar builds the logo tile-by-tile (hologram → solid) |
| 2–4 s | 120–239 | 360° Y-axis spin as an extruded metallic solid with bevel lighting and rotation-linked specular sweep |
| 4–8 s | 240–479 | Front-facing hold: gentle float, two light sweeps, energy pulses along the outlines, "DOUBLE ES LEGACY / STUDIO" reveal with sheen |
| 8–10 s | 480–599 | Text streaks away, logo dissolves in a clockwise radar sweep into spiralling cyan/magenta energy trails; trails wrap across the loop point |

The logo is the supplied artwork (`assets/logo_original.webp`), only cropped and resampled — never redrawn.
Masks, outlines, bevel maps and particle samples in `public/` and `src/data.json` are derived from its pixels by `scripts/prepare_assets.py`.

## Rebuild
```
pip install numpy scipy pillow opencv-python-headless
npm install
npm run prep     # regenerate derived assets
npm run studio   # preview
npm run render   # -> out/Double_ES_Legacy_Studio_Animated_Logo_Bug.mp4
```
