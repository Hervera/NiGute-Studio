import { fontSpec } from "./fonts.ts";
import type { SectionStyle } from "../model/post.ts";

export type Measurer = Pick<CanvasRenderingContext2D, "font" | "measureText">;
export type Fragment = {
  text: string;
  font: string;
  width: number;
  spacing: number;
  em: boolean;
  mark: boolean;
  /** Hand-drawn underline. */
  under: boolean;
  /** Overrides the section colour. */
  color?: string;
};
/** Brand colours for [lime:words] in the text. */
export const inkColors: Record<string, string> = {
  lime: "#DFFF32",
  teal: "#007A78",
  white: "#FFFFFF",
  charcoal: "#24211E",
};
const inkNames = Object.keys(inkColors),
  UNDER = "\uE000",
  END = "\uE001",
  FIRST = 0xe002;
const inkPairs = new RegExp(`\\[(${inkNames.join("|")}):([^\\[\\]]+)\\]`, "g");
/** Swaps the colour of [colour:words]; an empty name leaves plain words. */
export const recolor = (text: string, to: (name: string) => string) =>
  text.replace(inkPairs, (_, name, words) => (to(name) ? `[${to(name)}:${words}]` : words));
/**
 * Swaps complete [colour:words] and __underlined__ pairs for single marks, so
 * unfinished ones, blanks such as ____ and names like __init__ stay as typed.
 */
const markPairs = (line: string) =>
  line
    .replace(
      inkPairs,
      (_, name, words) => String.fromCharCode(FIRST + inkNames.indexOf(name)) + words + END,
    )
    .replace(/(?<![_\w])__(?![_\s])([^_]*[^_\s])__(?![_\w])/g, `${UNDER}$1${UNDER}`);
/** False for blanks, invisible characters and markup on its own, such as "*". */
export const hasWords = (text: string) =>
  /[^\p{Cc}\p{Cf}\p{Z}\uE000-\uE005\u2800\u3164]/u.test(
    text.split("\n").map((line) => markPairs(line).replace(/\*|==/g, "")).join(""),
  );
// Keeps emoji and combining accents whole.
const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });
export const graphemes = (text: string) =>
  [...segmenter.segment(text)].map((s) => s.segment);

/** A word (or a run of spaces) that must stay on one line. */
export type Token = { space: boolean; width: number; parts: Fragment[] };

export function measure(
  c: Measurer,
  text: string,
  font: string,
  spacing: number,
) {
  c.font = font;
  return c.measureText(text).width + spacing * graphemes(text).length;
}
/** Ascent and descent of the font itself, so lines sit on an even rhythm. */
export function verticalMetrics(c: Measurer, font: string, size: number) {
  c.font = font;
  const m = c.measureText("Hg");
  return {
    ascent: m.fontBoundingBoxAscent ?? size * 0.95,
    descent: m.fontBoundingBoxDescent ?? size * 0.25,
  };
}
/** Breaks a word too long for any line into pieces that can wrap anywhere. */
const splitToken = (c: Measurer, token: Token): Token[] =>
  token.parts.flatMap((part) =>
    graphemes(part.text).map((text) => {
      const width = measure(c, text, part.font, part.spacing);
      return { space: false, width, parts: [{ ...part, text, width }] };
    }),
  );
/** Splits one source line into words, applying *emphasis* and ==highlight==. */
export function tokenize(
  c: Measurer,
  line: string,
  style: SectionStyle,
  emphasis: SectionStyle,
  maxWidth: number,
): Token[] {
  const tokens: Token[] = [],
    plain = fontSpec(style, style.size),
    strong = fontSpec(emphasis, emphasis.size);
  let mode = "",
    under = false,
    color: string | undefined;
  const add = (typed: string) => {
    const text = style.uppercase ? typed.toLocaleUpperCase() : typed,
      space = !text.trim(),
      em = mode === "*",
      font = em ? strong : plain,
      spacing = (em ? emphasis : style).letterSpacing,
      width = measure(c, text, font, spacing);
    const part = {
      text,
      font,
      width,
      spacing,
      em,
      mark: mode === "==",
      under,
      color,
    };
    const last = tokens.at(-1);
    // Text touching the previous word, such as the comma in "*stop*,".
    if (last && last.space === space) {
      last.parts.push(part);
      last.width += width;
    } else tokens.push({ space, width, parts: [part] });
  };
  for (const run of markPairs(line).split(/(\*|==|[\uE000-\uE005])/)) {
    if (run === UNDER) {
      under = !under;
      continue;
    }
    if (run >= END && run <= "\uE005" && run.length === 1) {
      color = inkColors[inkNames[run.charCodeAt(0) - FIRST]];
      continue;
    }
    if (run === "*" || run === "==") {
      mode = mode === run ? "" : run;
      continue;
    }
    for (const text of run.split(/( +)/).filter(Boolean)) add(text);
  }
  // Judge whole words as they will be drawn: bold parts are wider, and a word
  // can be too long only once its differently formatted parts are joined.
  return tokens.flatMap((t) =>
    t.space || t.width <= maxWidth ? [t] : splitToken(c, t),
  );
}
