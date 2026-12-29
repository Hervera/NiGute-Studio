import { sectionKeys } from "./post.ts";
import type { Post, SectionStyle } from "./post.ts";

export const bundledFonts = [
  "Lora",
  "Libre Baskerville",
  "EB Garamond",
  "Playfair Display",
  "Merriweather",
  "Inter",
  "DM Sans",
];
export const systemFonts = [
  "Georgia",
  "Times New Roman",
  "Arial",
  "Trebuchet MS",
  "Courier New",
];
export const weights: [number, string][] = [
  [400, "Regular"],
  [500, "Medium"],
  [600, "SemiBold"],
  [700, "Bold"],
];
export function fontSpec(
  s: Pick<SectionStyle, "font" | "weight" | "italic">,
  size: number,
) {
  return `${s.italic ? "italic " : ""}${s.weight} ${size}px "${s.font}", serif`;
}
/** Emphasised words share the family and size of the text around them. */
export const emphasized = (s: SectionStyle): SectionStyle => ({
  ...s,
  weight: 700,
  italic: true,
});

/** Every font face a post draws with, and the characters drawn in it. */
export function requiredFonts(post: Post) {
  const need = new Map<string, string>();
  for (const key of sectionKeys) {
    const text = post[key],
      s = post.styles[key];
    if (!text.trim()) continue;
    for (const style of text.includes("*") ? [s, emphasized(s)] : [s]) {
      const spec = fontSpec(style, 40);
      need.set(spec, (need.get(spec) ?? "") + text);
    }
  }
  return [...need];
}
export const fontsReady = (post: Post) =>
  requiredFonts(post).every(([spec, text]) => document.fonts.check(spec, text));

/** Resolves once every face is usable; rejects rather than draw a fallback. */
export async function ensureFonts(post: Post) {
  if (fontsReady(post)) return;
  await Promise.all(
    requiredFonts(post).map(([spec, text]) => document.fonts.load(spec, text)),
  );
  await document.fonts.ready;
  if (!fontsReady(post)) throw Error("A font could not be loaded.");
}

const installed = new Map<string, boolean>();
function isInstalled(font: string) {
  let found = installed.get(font);
  if (found === undefined) {
    const c = document.createElement("canvas").getContext("2d")!;
    const width = (family: string) => {
      c.font = `72px ${family}`;
      return c.measureText("mmmwwwlli0Oag&").width;
    };
    found = ["monospace", "serif", "sans-serif"].some(
      (f) => width(`"${font}", ${f}`) !== width(f),
    );
    installed.set(font, found);
  }
  return found;
}
const inRange = (code: number, range: string) =>
  range.split(",").some((part) => {
    const [from, to = from] = part.trim().replace(/^U\+/i, "").split("-");
    return code >= parseInt(from, 16) && code <= parseInt(to, 16);
  });
/** Explains when the device, not the bundle, has to supply some glyphs. */
export function fontNotice(post: Post): string {
  const missing = new Set<string>();
  for (const key of sectionKeys) {
    const { font } = post.styles[key],
      text = post[key];
    if (!text.trim()) continue;
    if (!bundledFonts.includes(font)) {
      if (!isInstalled(font))
        return `${font} is not installed on this device, so a substitute is shown.`;
      continue;
    }
    const ranges = [...document.fonts]
      .filter((f) => f.family.replace(/["']/g, "") === font)
      .map((f) => f.unicodeRange);
    for (const ch of new Set(text))
      if (/\S/.test(ch) && !ranges.some((r) => inRange(ch.codePointAt(0)!, r)))
        missing.add(ch);
  }
  return missing.size
    ? `Not in the bundled font, so a device font is used: ${[...missing].slice(0, 8).join(" ")}`
    : "";
}
