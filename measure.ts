import { emphasized, fontSpec } from "./fonts.ts";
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
/** A word (or a run of spaces) that must stay on one line. */
export type Token = { space: boolean; width: number; parts: Fragment[] };

export function measure(
  c: Measurer,
  text: string,
  font: string,
  spacing: number,
) {
  c.font = font;
  return c.measureText(text).width + spacing * [...text].length;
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
/** Splits one source line into words, applying *emphasis* and ==highlight==. */
export function tokenize(
  c: Measurer,
  line: string,
  style: SectionStyle,
  size: number,
  maxWidth: number,
): Token[] {
  const tokens: Token[] = [],
    plain = fontSpec(style, size),
    strong = fontSpec(emphasized(style), size);
  let mode = "";
  const add = (text: string, fresh: boolean) => {
    const space = !text.trim(),
      em = mode === "*",
      font = em ? strong : plain,
      width = measure(c, text, font, style.letterSpacing);
    const part = {
      text,
      font,
      width,
      spacing: style.letterSpacing,
      em,
      mark: mode === "==",
    };
    const last = tokens.at(-1);
    // Text touching the previous word, such as the comma in "*stop*,".
    if (!fresh && last && last.space === space) {
      last.parts.push(part);
      last.width += width;
    } else tokens.push({ space, width, parts: [part] });
  };
  for (const run of line.split(/(\*|==)/)) {
    if (run === "*" || run === "==") {
      mode = mode === run ? "" : run;
      continue;
    }
    for (const text of run.split(/( +)/).filter(Boolean)) {
      if (measure(c, text, plain, style.letterSpacing) > maxWidth)
        for (const ch of text) add(ch, true);
      else add(text, false);
    }
  }
  return tokens;
}
