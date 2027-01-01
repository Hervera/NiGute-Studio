import type { Layout } from "./layout.ts";
import { inkColors, recolor } from "./measure.ts";
import { rgb } from "./noise.ts";
import { emphasisIn } from "../model/post.ts";
import { isBrand, socials } from "../model/social.ts";
import type { Handle } from "../model/social.ts";
import type { Content, Post, SectionKey, SectionStyle } from "../model/post.ts";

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
const required = (s: Pick<SectionStyle, "size" | "weight">) =>
  s.size >= 64 && s.weight >= 700 ? 3 : 4.5;

/** WCAG asks for 3:1 for icons. */
const ICON_RATIO = 3;
/** A colour chosen for the user has to be clearer than that, as small text is. */
const CLEAR_RATIO = 4.5;
/**
 * The colour of a signature icon. Brand colours are the owner's own if it stands
 * out, else black or white, whichever is clearer. Marks that may not be tinted
 * get black or white instead of a custom colour.
 */
export function iconInk(post: Post, id: Handle): string {
  const { ink, color } = post.iconStyle,
    { color: own, tint } = socials[id],
    text = post.styles.handle.color,
    back = rgb(post.background),
    ratio = (c: string) => contrast(rgb(c), back);
  if (ink === "mono" || !(isBrand(id) || ink === "custom")) return text;
  if (ink === "custom" && tint) return color || text;
  if (ink === "brand" && own && ratio(own) >= CLEAR_RATIO) return own;
  return ratio("#000000") >= ratio(LIGHT) ? "#000000" : LIGHT;
}
/** Whether any signature icon is too faint, counting its opacity. */
export function weakIcons(post: Post, layout: Layout): boolean {
  const back = rgb(post.background);
  return layout.shapes.some((s) => {
    if (s.type !== "social") return false;
    const seen = rgb(s.color).map((v, i) => v * s.opacity + back[i] * (1 - s.opacity)) as Rgb;
    return contrast(seen, back) < ICON_RATIO;
  });
}

/** What a section's text is drawn on; the filled label has a colour of its own. */
const backdrop = (post: Post, key: SectionKey) =>
  rgb(key === "category" && post.decor.pill ? post.styles.category.color : post.background);
export type WeakInk = { section: SectionKey; name: string; ratio: number; needed: number };
/** Words the user coloured by hand that do not stand out from what is behind. */
export function weakInks(post: Post, layout: Layout): WeakInk[] {
  const weak = new Map<string, WeakInk>();
  for (const { section, parts } of layout.lines)
    for (const part of parts) {
      // Highlighted text has its own check, and is not drawn in this colour.
      if (!part.color || part.mark || !part.text.trim() || (section === "title" && post.marker.on)) continue;
      const [, weight, size] = part.font.match(/(\d+) ([\d.]+)px/)!,
        needed = required({ weight: +weight, size: +size }),
        ratio = contrast(rgb(part.color), backdrop(post, section)),
        name = Object.keys(inkColors).find((n) => inkColors[n] === part.color)!,
        key = section + name;
      if (ratio < needed && needed > (weak.get(key)?.needed ?? 0))
        weak.set(key, { section, name, ratio, needed });
    }
  return [...weak.values()];
}
const inkFields: Partial<Record<SectionKey, (keyof Content)[]>> = {
  author: ["author"],
  note: ["source", "date", "pageNumber"],
  items: ["items"],
  value: ["statistics"],
  label: ["statistics"],
  detail: ["statistics", "before", "after"],
};
/**
 * New text in which only the hard-to-read words change colour: to a brand
 * accent if one is clear enough, else to the clearest brand colour.
 */
export function correctInks(post: Post, layout: Layout): Partial<Post> {
  const patch: Partial<Post> = {};
  for (const { section, name, needed } of weakInks(post, layout)) {
    const behind = backdrop(post, section),
      ratio = (n: string) => contrast(rgb(inkColors[n]), behind),
      names = Object.keys(inkColors),
      best =
        ["lime", "teal"].find((n) => ratio(n) >= needed) ??
        names.reduce((a, b) => (ratio(b) > ratio(a) ? b : a));
    const fix = (text: string) => recolor(text, (n) => (n === name ? best : n)),
      now = { ...post, ...patch };
    for (const key of inkFields[section] ?? [section as keyof Content])
      if (key === "items")
        patch.items = now.items.map((i) => ({ ...i, text: fix(i.text) }));
      else if (key === "statistics")
        patch.statistics = now.statistics.map((s) =>
          section === "value"
            ? { ...s, prefix: fix(s.prefix), value: fix(s.value), suffix: fix(s.suffix) }
            : { ...s, [section]: fix(s[section as "label" | "detail"]) },
        );
      else patch[key] = fix(now[key]);
  }
  return Object.fromEntries(
    Object.entries(patch).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(post[k as keyof Post])),
  );
}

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
