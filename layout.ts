import { fontSpec } from "./fonts.ts";
import { tokenize, verticalMetrics } from "./measure.ts";
import type { Fragment, Measurer, Token } from "./measure.ts";
import { emphasisIn, linkedKeys, sectionKeys, WIDTH } from "./post.ts";
import type { Post, SectionKey } from "./post.ts";

export type PlacedFragment = Fragment & { x: number };
export type Line = {
  section: SectionKey;
  x: number;
  width: number;
  baseline: number;
  size: number;
  parts: PlacedFragment[];
};
export type Layout = {
  lines: Line[];
  height: number;
  /** Rendered text sizes after smart-fit. */
  sizes: Record<SectionKey, number>;
  fitted: boolean;
  /** "padding" still exports; "canvas" means text would be cut off. */
  overflow: "none" | "padding" | "canvas";
  /** Which edges the overflow is at. */
  sides: { x: boolean; y: boolean };
};
type Scales = Record<SectionKey, number>;

const MIN_WRAP_SCALE = 0.88;
const MIN_BODY_SIZE = 26;
const words = (line: Token[]) => line.filter((t) => !t.space).length;
const widthOf = (line: Token[]) => line.reduce((w, t) => w + t.width, 0);
const isOrphan = (lines: Token[][], maxWidth: number) =>
  lines.length > 1 &&
  words(lines.at(-1)!) === 1 &&
  widthOf(lines.at(-1)!) < maxWidth * 0.4;

function trimEnd(line: Token[]) {
  while (line.at(-1)?.space) line.pop();
  return line;
}
export function wrap(tokens: Token[], maxWidth: number): Token[][] {
  const lines: Token[][] = [];
  let line: Token[] = [],
    width = 0;
  for (const t of tokens) {
    if (!t.space && line.length && width + t.width > maxWidth) {
      lines.push(trimEnd(line));
      line = [];
      width = 0;
    }
    if (t.space && !line.length) continue;
    line.push(t);
    width += t.width;
  }
  if (trimEnd(line).length) lines.push(line);
  return lines;
}
/** Gives a lone last word company by moving one word down to join it. */
export function avoidOrphan(lines: Token[][], maxWidth: number): Token[][] {
  if (!isOrphan(lines, maxWidth)) return lines;
  const before = lines.at(-2)!,
    last = lines.at(-1)!;
  if (words(before) < 3) return lines;
  const at = before.length - 2; // [..., space, word]
  if (!before[at].space) return lines;
  const joined = [before[at + 1], before[at], ...last];
  if (widthOf(joined) > maxWidth) return lines;
  return [...lines.slice(0, -2), trimEnd(before.slice(0, at)), joined];
}

/** The area a line really inks, which can pass its measured box. */
function inkBox(c: Measurer, line: Line) {
  const box = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity };
  for (const part of line.parts) {
    c.font = part.font;
    const m = c.measureText(part.text);
    // Letter spacing is added between glyphs, so it moves the right edge.
    const spread = part.width - m.width - part.spacing;
    box.left = Math.min(box.left, part.x - (m.actualBoundingBoxLeft ?? 0));
    box.right = Math.max(
      box.right,
      part.x + (m.actualBoundingBoxRight ?? m.width) + spread,
    );
    box.top = Math.min(
      box.top,
      line.baseline - (m.actualBoundingBoxAscent ?? line.size * 0.75),
    );
    box.bottom = Math.max(
      box.bottom,
      line.baseline + (m.actualBoundingBoxDescent ?? line.size * 0.25),
    );
  }
  return box;
}
const same = (n: number): Scales => ({
  title: n,
  intro: n,
  body: n,
  closing: n,
  handle: n,
});
const px = (n: number) => Math.round(n * 10) / 10;

export function layoutPost(c: Measurer, post: Post): Layout {
  const maxWidth = WIDTH - post.padX * 2;
  const tokens = (key: SectionKey, text: string, scale: number) => {
    const [style, emphasis] = [post.styles[key], emphasisIn(post, key)].map(
      (s) => ({ ...s, size: px(s.size * scale) }),
    );
    return tokenize(c, text, style, emphasis, maxWidth);
  };

  function compose(scales: Scales, spaceScale: number): Layout {
    const lines: Line[] = [];
    let y = 0;
    for (const key of sectionKeys) {
      const text = post[key].trim();
      if (!text) continue;
      const style = post.styles[key],
        size = px(style.size * scales[key]),
        lineHeight = size * style.lineHeight,
        // The section's own font, so emphasis never moves a baseline.
        { ascent, descent } = verticalMetrics(c, fontSpec(style, size), size);
      y += style.before * spaceScale;
      for (const source of text.split("\n")) {
        if (!source.trim()) {
          y += post.paragraphGap * spaceScale;
          continue;
        }
        const rows = avoidOrphan(
          wrap(tokens(key, source, scales[key]), maxWidth),
          maxWidth,
        );
        for (const row of rows) {
          const parts = row.flatMap((t) => t.parts),
            width = widthOf(row) - parts.at(-1)!.spacing,
            free = WIDTH - post.padX * 2 - width;
          const left =
            post.padX +
            (style.align === "center"
              ? free / 2
              : style.align === "right"
                ? free
                : 0);
          let x = left;
          lines.push({
            section: key,
            x: left,
            width,
            size,
            baseline: y + (lineHeight - ascent - descent) / 2 + ascent,
            parts: parts.map((part) => {
              const placed = { ...part, x };
              x += part.width;
              return placed;
            }),
          });
          y += lineHeight;
        }
      }
      y += style.after * spaceScale;
    }
    // The offset stops at the vertical padding, so it never causes overflow.
    const slack = Math.max(0, (post.height - y) / 2 - post.padY),
      offset = Math.min(slack, Math.max(-slack, post.offsetY)),
      top = (post.height - y) / 2 + offset;
    const clipped = { x: false, y: false },
      crowded = {
        x: lines.some((l) => l.width > maxWidth + 0.5),
        y: y > post.height - post.padY * 2 + 0.5,
      };
    for (const line of lines) {
      line.baseline += top;
      const ink = inkBox(c, line);
      // Under a pixel is only the soft edge of a letter.
      if (ink.left < -1 || ink.right > WIDTH + 1) clipped.x = true;
      if (ink.top < -1 || ink.bottom > post.height + 1) clipped.y = true;
    }
    const cut = clipped.x || clipped.y;
    const sizes = same(0);
    for (const key of sectionKeys)
      sizes[key] = px(post.styles[key].size * scales[key]);
    return {
      lines,
      height: y,
      sizes,
      fitted: sectionKeys.some((k) => post[k].trim() && scales[k] < 1),
      overflow: cut
        ? "canvas"
        : crowded.x || crowded.y
          ? "padding"
          : "none",
      sides: cut ? clipped : crowded,
    };
  }

  /** Counts lone last words and lines that only just spill onto a second row. */
  function untidy(keys: SectionKey[], scale: number) {
    let count = 0;
    for (const key of keys)
      for (const source of post[key].trim().split("\n")) {
        const rows = wrap(tokens(key, source, scale), maxWidth);
        if (isOrphan(rows, maxWidth)) count++;
        if (rows.length === 2) count++;
      }
    return count;
  }
  function tidyScales() {
    const scales = same(1);
    const groups: SectionKey[][] = post.linkSizes
      ? [linkedKeys, ["handle"]]
      : sectionKeys.map((k) => [k]);
    for (const keys of groups) {
      let best = untidy(keys, 1);
      for (let n = 99; best && n >= MIN_WRAP_SCALE * 100; n--) {
        const count = untidy(keys, n / 100);
        if (count < best) {
          best = count;
          for (const key of keys) scales[key] = n / 100;
        }
      }
    }
    return scales;
  }

  if (!post.smartFit) return compose(same(1), 1);
  const tidy = compose(tidyScales(), 1);
  if (tidy.overflow === "none") return tidy;
  // Too tall: shrink everything together, but never below a readable body.
  let low = Math.min(
      100,
      Math.ceil((MIN_BODY_SIZE / post.styles.body.size) * 100),
    ),
    high = 100;
  let best = compose(same(low / 100), low / 100);
  while (low < high) {
    const mid = Math.ceil((low + high) / 2),
      attempt = compose(same(mid / 100), mid / 100);
    if (attempt.overflow === "none") {
      best = attempt;
      low = mid;
    } else high = mid - 1;
  }
  return best;
}
