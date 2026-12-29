import { noise, rgb } from "./noise.ts";

export type Stroke = {
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  opacity: number;
  /** How far the stroke runs past the text; its ragged ends stay near this. */
  extend: number;
  seed: number;
};
const clamp = (v: number) => Math.min(1, Math.max(0, v));

/** Ink coverage (0–1) of a hand-drawn stroke at a pixel inside its box. */
function coverage(
  x: number,
  y: number,
  w: number,
  h: number,
  extend: number,
  seed: number,
) {
  const v = y / h,
    round = Math.abs(2 * v - 1) ** 2.4,
    end = Math.min(h * 0.42, w * 0.2, Math.max(4, extend * 1.25));
  // Each end is a set of bristle tongues that stop at different points.
  const tongue = (s: number) =>
    end *
    (0.42 * round +
      0.42 * noise(v * 5.5, s, seed) +
      0.12 * noise(y / 3, s, seed + 1));
  const wander = (s: number) =>
    h * (0.05 * noise(x / 120, s, seed) + 0.03 * noise(x / 11, s, seed + 2));
  // The pen lifts slightly towards the right.
  const lift = h * 0.13 * clamp((x - w + h * 1.1) / (h * 1.1)) ** 2;
  const top = y - wander(3) - lift,
    bottom = h - y - wander(5),
    side = Math.min(x - tongue(7), w - x - tongue(9));
  const edge = Math.min(top, bottom, side);
  if (edge <= 0) return 0;
  // Near any edge the ink only catches the raised grain of the paper.
  const feather = h * (bottom < top ? 0.13 : 0.085),
    grain =
      noise(x / 2.6, y / 1.9, seed + 3) * 0.7 +
      noise(x / 6, y / 3, seed + 4) * 0.3;
  const ink = clamp((edge / feather - grain * 0.9 + 0.12) * 3.2);
  const streak =
    0.1 * noise(x / 90, y / 3.2, seed + 5) +
    0.05 * noise(x / 3, y / 2.2, seed + 6);
  return ink * (1 - streak);
}

const cache = new Map<string, HTMLCanvasElement>();
export function paintStroke(c: CanvasRenderingContext2D, stroke: Stroke) {
  const w = Math.max(1, Math.round(stroke.width)),
    h = Math.max(1, Math.round(stroke.height)),
    key = [w, h, stroke.color, stroke.opacity, stroke.extend, stroke.seed].join();
  let brush = cache.get(key);
  if (!brush) {
    brush = document.createElement("canvas");
    brush.width = w;
    brush.height = h;
    const b = brush.getContext("2d")!,
      image = b.createImageData(w, h),
      [red, green, blue] = rgb(stroke.color);
    for (let y = 0, p = 0; y < h; y++)
      for (let x = 0; x < w; x++, p += 4) {
        image.data[p] = red;
        image.data[p + 1] = green;
        image.data[p + 2] = blue;
        image.data[p + 3] =
          255 * stroke.opacity * coverage(x + 0.5, y + 0.5, w, h, stroke.extend, stroke.seed);
      }
    b.putImageData(image, 0, 0);
    if (cache.size > 24) cache.delete(cache.keys().next().value!);
    cache.set(key, brush);
  }
  // Whole pixels avoid resampling, which would soften the grain.
  c.drawImage(brush, Math.round(stroke.x), Math.round(stroke.y));
}
