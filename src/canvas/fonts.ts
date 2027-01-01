import { bundledFonts, fitFace } from "./font-list.ts";
import { drawnText } from "../model/content.ts";
import { defaultKit, loadLogo, logoReady, needsLogo } from "../model/kit.ts";
import type { Kit } from "../model/kit.ts";
import { emphasisIn } from "../model/post.ts";
import type { Post, SectionStyle } from "../model/post.ts";

export function fontSpec(
  s: Pick<SectionStyle, "font" | "weight" | "italic">,
  size: number,
) {
  return `${s.italic ? "italic " : ""}${s.weight} ${size}px "${s.font}", serif`;
}
/** Every font face a post draws with, and the characters drawn in it. */
export function requiredFonts(post: Post, kit = defaultKit) {
  const need = new Map<string, string>();
  for (const { key, text, style } of drawnText(post, kit)) {
    const s = fitFace({ ...post.styles[key], ...style });
    for (const style of text.includes("*") ? [s, emphasisIn(post, key)] : [s]) {
      const spec = fontSpec(style, 40);
      need.set(
        spec,
        (need.get(spec) ?? "") + text + (s.uppercase ? text.toLocaleUpperCase() : ""),
      );
    }
  }
  return [...need];
}
const familyOf = (face: FontFace) => face.family.replace(/["']/g, "");
/** Without its stylesheet a bundled font is unknown, and check() calls that ready. */
const isRegistered = (font: string) =>
  !bundledFonts.includes(font) || [...document.fonts].some((f) => familyOf(f) === font);
/** True when everything needed to draw is loaded: the fonts and the logo. */
export const fontsReady = (post: Post, kit = defaultKit) =>
  (!needsLogo(post) || logoReady(kit)) &&
  requiredFonts(post, kit).every(
    ([spec, text]) => isRegistered(spec.split('"')[1]) && document.fonts.check(spec, text),
  );

/** Resolves once every face is usable; rejects rather than draw a fallback. */
export async function ensureFonts(post: Post, kit = defaultKit) {
  if (fontsReady(post, kit)) return;
  // A logo that cannot be read is left out; missing fonts are an error.
  if (needsLogo(post)) await loadLogo(kit).catch(() => {});
  await Promise.all(
    requiredFonts(post, kit).map(([spec, text]) => document.fonts.load(spec, text)),
  );
  await document.fonts.ready;
  if (!fontsReady(post, { ...kit, logo: "" })) throw Error("A font could not be loaded.");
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
export function fontNotice(post: Post, kit: Kit): string {
  const missing = new Set<string>();
  const used = drawnText(post, kit).flatMap(({ key, text }) => {
    const fonts = [post.styles[key].font];
    if (text.includes("*")) fonts.push(emphasisIn(post, key).font);
    return [...new Set(fonts)].map((font) => ({ font, text }));
  });
  for (const { font, text } of used) {
    if (!bundledFonts.includes(font)) {
      if (!isInstalled(font))
        return `${font} is not installed on this device, so a substitute is shown.`;
      continue;
    }
    const ranges = [...document.fonts]
      .filter((f) => familyOf(f) === font)
      .map((f) => f.unicodeRange);
    for (const ch of new Set(text))
      if (/\S/.test(ch) && !ranges.some((r) => inRange(ch.codePointAt(0)!, r)))
        missing.add(ch);
  }
  return missing.size
    ? `Not in the bundled font, so a device font is used: ${[...missing].slice(0, 8).join(" ")}`
    : "";
}
