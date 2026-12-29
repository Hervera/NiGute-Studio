import { paintStroke } from "./highlight.ts";
import { layoutPost } from "./layout.ts";
import type { Layout, PlacedFragment } from "./layout.ts";
import { rgb } from "./noise.ts";
import { WIDTH } from "./post.ts";
import type { Post } from "./post.ts";
import { paintPaper } from "./texture.ts";

/** Dark or light ink, whichever reads better on the highlighter colour. */
function inkOn(color: string) {
  const [r, g, b] = rgb(color);
  return r * 0.299 + g * 0.587 + b * 0.114 > 128 ? "#171717" : "#FFFFFF";
}
function paintText(c: CanvasRenderingContext2D, part: PlacedFragment, y: number) {
  c.font = part.font;
  if (!part.spacing) {
    c.fillText(part.text, part.x, y);
    return;
  }
  // Placed by hand because not every browser has canvas letterSpacing.
  // Measuring the prefix keeps the kerning between letters.
  let prefix = "",
    count = 0;
  for (const ch of part.text) {
    c.fillText(
      ch,
      part.x + c.measureText(prefix).width + part.spacing * count++,
      y,
    );
    prefix += ch;
  }
}
/**
 * Paints a post. The preview, PNG export and batch all come through here, so
 * they cannot differ. Load fonts first (see ensureFonts).
 */
export function draw(canvas: HTMLCanvasElement, post: Post): Layout {
  const c = canvas.getContext("2d")!;
  canvas.width = WIDTH;
  canvas.height = post.height;
  c.textRendering = "geometricPrecision";
  const layout = layoutPost(c, post),
    { marker, styles } = post;
  paintPaper(
    c,
    post.height,
    post.background,
    post.texture.on ? post.texture.intensity : 0,
  );

  // All strokes go under all text, so no stroke covers a descender above it.
  layout.lines.forEach((line, n) => {
    const stroke = (x: number, width: number, extend: number, seed: number) => {
      const height = (line.size * marker.thickness) / 100;
      paintStroke(c, {
        x: x - extend,
        width: width + extend * 2,
        // Centred between the ascenders and descenders.
        y: line.baseline + line.size * (marker.offset / 100 - 0.385) - height / 2,
        height,
        color: marker.color,
        opacity: marker.opacity / 100,
        extend,
        seed,
      });
    };
    if (line.section === "title" && marker.on)
      stroke(line.x, line.width, marker.extend, 40 + n);
    let start: PlacedFragment | undefined;
    line.parts.forEach((part, i) => {
      if (!part.mark) return;
      start ??= part;
      if (line.parts[i + 1]?.mark) return;
      stroke(
        start.x,
        part.x + part.width - start.x,
        Math.min(marker.extend, line.size * 0.2),
        80 + n * 16 + i,
      );
      start = undefined;
    });
  });
  for (const line of layout.lines)
    for (const part of line.parts) {
      c.fillStyle = part.mark
        ? inkOn(marker.color)
        : part.em
          ? post.emphasis
          : styles[line.section].color;
      paintText(c, part, line.baseline);
    }
  return layout;
}
