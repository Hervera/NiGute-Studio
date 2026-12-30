import { fontSpec } from "./fonts.ts";
import type { SectionStyle } from "./post.ts";

export type Measurer = Pick<CanvasRenderingContext2D, "font" | "measureText">;
export type Fragment = {
  text: string;
  font: string;
  width: number;
  spacing: number;
  em: boolean;
  mark: boolean;
};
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
  let mode = "";
  const add = (text: string) => {
    const space = !text.trim(),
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
    };
    const last = tokens.at(-1);
    // Text touching the previous word, such as the comma in "*stop*,".
    if (last && last.space === space) {
      last.parts.push(part);
      last.width += width;
    } else tokens.push({ space, width, parts: [part] });
  };
  for (const run of line.split(/(\*|==)/)) {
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
