import { headlineInk, inlineInk, weakIcons, weakInks } from "./contrast.ts";
import { paintPage, paintShapes } from "./decor.ts";
import { paintStroke } from "./highlight.ts";
import { defaultKit, logoImage } from "../model/kit.ts";
import { layoutPost } from "./layout.ts";
import type { Layout, PlacedFragment } from "./layout.ts";
import { graphemes } from "./measure.ts";
import { unitHeight, WIDTH } from "../model/post.ts";
import type { Post } from "../model/post.ts";
import { paintPaper } from "./texture.ts";

function paintText(
  c: CanvasRenderingContext2D,
  part: PlacedFragment,
  y: number,
  kerned: boolean,
) {
  c.font = part.font;
  if (!part.spacing) {
    c.fillText(part.text, part.x, y);
    return;
  }
  // Placed by hand because not every browser has canvas letterSpacing.
  // Measuring with the letter included keeps the kerning before it. The classic
  // designs apply it one letter late; published posts rely on that spacing.
  let prefix = "",
    count = 0;
  for (const ch of graphemes(part.text)) {
    c.fillText(
      ch,
      part.x +
        (kerned
          ? c.measureText(prefix + ch).width - c.measureText(ch).width
          : c.measureText(prefix).width) +
        part.spacing * count++,
      y,
    );
    prefix += ch;
  }
}
/** Text that is hard to read with the chosen colours. */
export function contrastNotice(post: Post, layout: Layout): string {
  const weak = layout.lines.some(({ section, parts }) =>
      parts.some((part) =>
        part.mark
          ? !inlineInk(post, post.styles[section]).readable
          : section === "title" &&
            post.marker.on &&
            !headlineInk(post, part.em).readable,
      ),
    ),
    names = [...new Set(weakInks(post, layout).map((w) => w.name))];
  return [
    weak &&
      "Highlighted text is hard to read. Change the text or highlight colour, or the highlight opacity.",
    names.length &&
      `Words coloured ${names.join(" and ")} are hard to read on this background.`,
    weakIcons(post, layout) &&
      "Signature icons are hard to see. Change their colour or raise their opacity.",
  ]
    .filter(Boolean)
    .join(" ");
}
/**
 * Paints a post. The preview, PNG export and batch all come through here, so
 * they cannot differ. Load fonts first (see ensureFonts).
 */
export function draw(canvas: HTMLCanvasElement, post: Post, kit = defaultKit): Layout {
  const c = canvas.getContext("2d")!;
  canvas.width = post.width;
  canvas.height = post.height;
  c.textRendering = "geometricPrecision";
  const layout = layoutPost(c, post, kit),
    { marker, styles } = post;
  paintPaper(
    c,
    post.width,
    post.height,
    post.background,
    post.texture.on ? post.texture.intensity : 0,
  );
  // Everything else is placed in units of a picture 1080 wide.
  if (post.width !== WIDTH) c.scale(post.width / WIDTH, post.width / WIDTH);
  paintPage(c, post, layout, unitHeight(post));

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
  paintShapes(c, layout.shapes, logoImage(kit));
  for (const line of layout.lines)
    for (const part of line.parts) {
      c.fillStyle = part.mark
        ? inlineInk(post, styles[line.section]).color
        : line.section === "title" && marker.on
          ? headlineInk(post, part.em).color
          : (part.color ??
            line.color ??
            (part.em ? post.emphasis : styles[line.section].color));
      paintText(c, part, line.baseline, post.kind !== "classic");
    }
  return layout;
}
