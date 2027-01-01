// Artwork around the text: rules, hand-drawn marks, icons and the logo.
import type { Layout, Shape } from "./layout.ts";
import { hash } from "./noise.ts";
import { WIDTH } from "../model/post.ts";
import type { Post } from "../model/post.ts";
import { isBrand, socials } from "../model/social.ts";

type Canvas = CanvasRenderingContext2D;
type Point = [number, number];

// Drawn on a 24 × 24 grid with a 1.7 stroke.
const icons: Record<string, string> = {
  bulb: "M9 18.5h6M10 21.5h4M8.6 15.6C6.9 14.4 5.8 12.5 5.8 10.3a6.2 6.2 0 0 1 12.4 0c0 2.2-1.1 4.1-2.8 5.3-.5.4-.6.8-.6 1.4H9.2c0-.6-.1-1-.6-1.4M12 1.2v.6M3.2 4l.5.4M20.8 4l-.5.4",
  book: "M12 6.2C10.2 4.8 7.4 4.2 3 4.4v13.8c4.4-.2 7.2.4 9 1.8 1.8-1.4 4.6-2 9-1.8V4.4c-4.4-.2-7.2.4-9 1.8V20",
  star: "M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8z",
  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 6.6V12l3.6 2.2",
  coin: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M14.8 8.8c-.6-.9-1.6-1.3-2.8-1.3-1.6 0-2.8.8-2.8 2.1 0 3.1 5.8 1.5 5.8 4.7 0 1.4-1.3 2.2-3 2.2-1.3 0-2.4-.5-3-1.5M12 5.8v1.7M12 16.5v1.7",
  leaf: "M5 20.5C5 11 10 5 20.5 3.5 21 14 16.5 19.5 9.5 18.5M5 20.5c1.5-4.5 4.5-7.5 9-9.5",
  arrow: "M3.5 12h16M13.5 6l6 6-6 6",
};

/** A pen line through points, slightly unsteady but always the same. */
function pen(c: Canvas, points: Point[], width: number, seed: number) {
  c.lineWidth = width;
  c.lineCap = c.lineJoin = "round";
  c.beginPath();
  points.forEach(([x, y], i) => {
    const px = x + (hash(i, 1, seed) - 0.5) * width * 0.9,
      py = y + (hash(i, 2, seed) - 0.5) * width * 0.9;
    if (!i) c.moveTo(px, py);
    else {
      const [bx, by] = points[i - 1],
        bend = (hash(i, 3, seed) - 0.5) * width * 1.6;
      c.quadraticCurveTo((bx + x) / 2 + bend, (by + y) / 2 - bend, px, py);
    }
  });
  c.stroke();
}
function paintShape(c: Canvas, s: Shape, logo?: HTMLImageElement) {
  const { x, y } = s,
    seed = s.seed ?? 1;
  c.fillStyle = c.strokeStyle = s.color;
  switch (s.type) {
    case "rule":
      c.fillRect(x, y, s.width, s.height);
      return;
    case "pill":
      c.beginPath();
      c.roundRect(x, y, s.width, s.height, s.height / 2);
      c.fill();
      return;
    case "glyph":
      c.font = s.font;
      c.fillText(s.text, x, y);
      return;
    case "check":
      pen(
        c,
        [
          [x + s.size * 0.02, y + s.size * 0.56],
          [x + s.size * 0.34, y + s.size * 0.92],
          [x + s.size * 1.02, y + s.size * 0.02],
        ],
        s.size * 0.15,
        seed,
      );
      return;
    case "box": {
      const a = s.size * 0.06,
        b = s.size * 0.9;
      pen(
        c,
        [[x + a, y + a], [x + b, y + a], [x + b, y + b], [x + a, y + b], [x + a, y + a]],
        s.size * 0.08,
        seed,
      );
      return;
    }
    case "bullet":
      c.beginPath();
      c.arc(x + s.size * 0.4, y + s.size * 0.52, s.size * 0.17, 0, Math.PI * 2);
      c.fill();
      return;
    case "underline": {
      const steps = Math.max(2, Math.round(s.width / 90)),
        points = Array.from({ length: steps + 1 }, (_, i): Point => [
          x + (s.width * i) / steps,
          y + (hash(i, 4, seed) - 0.5) * s.size * 0.05 - (i / steps) * s.size * 0.02,
        ]);
      pen(c, points, s.size * 0.065, seed);
      return;
    }
    case "icon":
      c.save();
      c.translate(x, y);
      c.scale(s.size / 24, s.size / 24);
      c.lineWidth = 1.7;
      c.lineCap = c.lineJoin = "round";
      c.stroke(new Path2D(icons[s.name]));
      c.restore();
      return;
    case "social": {
      const { path: d, box } = socials[s.network],
        path = new Path2D(d);
      c.save();
      c.globalAlpha = s.opacity;
      c.translate(x, y);
      c.scale(s.size / box[2], s.size / box[2]);
      c.translate(-box[0], -box[1]);
      if (!isBrand(s.network)) {
        c.lineWidth = 2;
        c.lineCap = c.lineJoin = "round";
        c.stroke(path);
      } else c.fill(path);
      c.restore();
      return;
    }
    case "logo": {
      if (!logo) return;
      if (!s.round) {
        c.drawImage(logo, x, y, s.width, s.height);
        return;
      }
      // The middle square of the logo, cut to a circle.
      const w = logo.naturalWidth,
        h = logo.naturalHeight,
        side = Math.min(w, h);
      c.save();
      c.beginPath();
      c.arc(x + s.width / 2, y + s.height / 2, s.width / 2, 0, Math.PI * 2);
      c.clip();
      c.drawImage(logo, (w - side) / 2, (h - side) / 2, side, side, x, y, s.width, s.height);
      c.restore();
    }
  }
}
export function paintShapes(c: Canvas, shapes: Shape[], logo?: HTMLImageElement) {
  for (const shape of shapes) paintShape(c, shape, logo);
}
const MARGIN = "#D9777F";
export function paintPage(c: Canvas, post: Post, layout: Layout, height: number) {
  const { page, padX } = post;
  if (layout.grid) {
    const { at, spacing } = layout.grid;
    c.save();
    c.globalAlpha = page.opacity / 100;
    c.fillStyle = page.color;
    // The first rule leaves room for a header, like a real page.
    let y = at - Math.floor(at / spacing) * spacing;
    while (y < spacing * 0.9) y += spacing;
    for (; y < height - 8; y += spacing) c.fillRect(0, Math.round(y), WIDTH, 2);
    c.restore();
  }
  if (page.margin) {
    c.save();
    c.globalAlpha = 0.6;
    c.fillStyle = MARGIN;
    c.fillRect(Math.round(Math.max(8, padX - 34)), 0, 3, height);
    c.restore();
  }
}
