import { hash, noise, rgb } from "./noise.ts";
import { WIDTH } from "./post.ts";

const MAX_HEIGHT = 1920;
let relief: Float32Array | undefined;

/** Signed paper relief in colour levels, shared by every format. */
function paperRelief() {
  if (relief) return relief;
  const w = WIDTH,
    h = MAX_HEIGHT,
    ridge = new Float32Array(w * (h + 2)),
    out = new Float32Array(w * h);
  for (let y = 0; y < h + 2; y++)
    for (let x = 0; x < w; x++) {
      const bend = noise(x / 11, y / 9, 11) * 4;
      ridge[y * w + x] =
        noise(x / 5.2, (y + bend) / 2.7, 12) * 0.65 +
        noise(x / 2.4, (y + bend) / 1.7, 13) * 0.35;
    }
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      out[i] =
        // Light from above picks out the pressed, slightly horizontal grain.
        (ridge[i + 2 * w] - ridge[i]) * 11 +
        (noise(x / 280, y / 210, 14) - 0.5) * 5 +
        (noise(x / 46, y / 24, 15) - 0.5) * 2.5 +
        (hash(x, y, 16) - 0.5) * 4;
    }
  // Fine curved fibres, some lighter and some darker than the sheet.
  for (let f = 0; f < 620; f++) {
    let x = hash(f, 1, 17) * w,
      y = hash(f, 2, 17) * h,
      angle = (hash(f, 3, 17) - 0.5) * 2.2;
    const length = 14 + hash(f, 4, 17) * 44,
      turn = (hash(f, 5, 17) - 0.5) * 0.07,
      tone = hash(f, 6, 17) > 0.45 ? -6 : 5;
    for (let s = 0; s < length; s++) {
      const ix = Math.floor(x),
        iy = Math.floor(y),
        fy = y - iy,
        fade = tone * Math.min(1, s / 6, (length - s) / 6);
      if (ix >= 0 && ix < w && iy >= 0 && iy < h - 1) {
        out[iy * w + ix] += fade * (1 - fy);
        out[(iy + 1) * w + ix] += fade * fy;
      }
      x += Math.cos(angle);
      y += Math.sin(angle);
      angle += turn;
    }
  }
  return (relief = out);
}

let cached: { key: string; image: ImageData } | undefined;
export function paintPaper(
  c: CanvasRenderingContext2D,
  height: number,
  background: string,
  intensity: number,
) {
  if (!intensity) {
    c.fillStyle = background;
    c.fillRect(0, 0, WIDTH, height);
    return;
  }
  const key = [height, background, intensity].join();
  if (cached?.key !== key) {
    const image = c.createImageData(WIDTH, height),
      data = image.data,
      field = paperRelief(),
      [r, g, b] = rgb(background),
      k = intensity / 50;
    for (let i = 0, p = 0; p < data.length; i++, p += 4) {
      const v = field[i] * k;
      // Paper shadows are warm: blue falls away faster than red.
      data[p] = r + v * 0.75;
      data[p + 1] = g + v * 0.95;
      data[p + 2] = b + v * 1.25;
      data[p + 3] = 255;
    }
    cached = { key, image };
  }
  c.putImageData(cached.image, 0, 0);
}
