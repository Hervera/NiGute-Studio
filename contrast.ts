import { rgb } from "./noise.ts";
import { emphasisIn } from "./post.ts";
import type { Post, SectionStyle } from "./post.ts";

const DARK = "#171717",
  LIGHT = "#FFFFFF",
  // The brush streaks let a little of the background through; see highlight.ts.
  INK_COVERAGE = 0.925;
type Rgb = [number, number, number];

function luminance(color: Rgb) {
  const [r, g, b] = color.map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return r * 0.2126 + g * 0.7152 + b * 0.0722;
}
/** WCAG contrast ratio, from 1 to 21. */
export function contrast(a: Rgb, b: Rgb) {
  const x = luminance(a),
    y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
/** The colour seen behind highlighted text: marker ink over the background. */
export function highlightBackdrop(post: Post): Rgb {
  const alpha = (post.marker.opacity / 100) * INK_COVERAGE,
    ink = rgb(post.marker.color),
    paper = rgb(post.background);
  return ink.map((v, i) => v * alpha + paper[i] * (1 - alpha)) as Rgb;
}
// WCAG asks for 3:1 for large bold text, such as a headline, and 4.5:1 below.
const required = (s: SectionStyle) =>
  s.size >= 64 && s.weight >= 700 ? 3 : 4.5;

export type HighlightInk = { color: string; readable: boolean };
/** Keeps the section's own colour if it reads well, else dark or light ink. */
export function inlineInk(post: Post, s: SectionStyle): HighlightInk {
  const back = highlightBackdrop(post),
    ratio = (color: string) => contrast(rgb(color), back);
  if (ratio(s.color) >= required(s)) return { color: s.color, readable: true };
  const color = ratio(DARK) >= ratio(LIGHT) ? DARK : LIGHT;
  return { color, readable: ratio(color) >= required(s) };
}
/** The headline keeps its chosen colour; emphasis gives way if unreadable. */
export function headlineInk(post: Post, em: boolean): HighlightInk {
  const s = post.styles.title,
    back = highlightBackdrop(post),
    ok = (color: string, style = s) =>
      contrast(rgb(color), back) >= required(style);
  return em && ok(post.emphasis, emphasisIn(post, "title"))
    ? { color: post.emphasis, readable: true }
    : { color: s.color, readable: ok(s.color) };
}
