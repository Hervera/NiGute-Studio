// Which weights and styles really exist, so none is ever faked by the browser.
type Faces = {
  weights: number[];
  italic: boolean;
};
const standard: Faces = { weights: [400, 500, 600, 700], italic: true },
  heavy = [...standard.weights, 800, 900];

export const bundled: Record<string, Faces> = {
  Lora: standard,
  "Libre Baskerville": standard,
  "EB Garamond": standard,
  "Playfair Display": standard,
  Merriweather: standard,
  // The same design with its optical size axis: finer detail at large sizes.
  "Merriweather Display": { weights: heavy, italic: false },
  "Source Serif 4": { weights: heavy, italic: true },
  Inter: { weights: [...standard.weights, 800], italic: true },
  "DM Sans": standard,
  Caveat: { weights: [400, 700], italic: false },
  "Patrick Hand": { weights: [400], italic: false },
};
export const bundledFonts = Object.keys(bundled);
export const systemFonts = [
  "Georgia",
  "Times New Roman",
  "Arial",
  "Trebuchet MS",
  "Courier New",
];
export const weightNames: Record<number, string> = {
  400: "Regular",
  500: "Medium",
  600: "SemiBold",
  700: "Bold",
  800: "ExtraBold",
  900: "Black",
};
export function facesOf(font: string): Faces {
  if (Object.hasOwn(bundled, font)) return bundled[font];
  return systemFonts.includes(font)
    ? { weights: [400, 700], italic: true }
    : standard;
}
/** Moves a style to the nearest weight and slant its font really has. */
export function fitFace<
  T extends { font: string; weight: number; italic: boolean },
>(style: T): T {
  const { weights, italic } = facesOf(style.font);
  const weight = weights.reduce((best, w) =>
    Math.abs(w - style.weight) < Math.abs(best - style.weight) ? w : best,
  );
  return { ...style, weight, italic: style.italic && italic };
}
