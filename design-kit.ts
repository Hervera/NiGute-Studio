// Helpers for writing a template without repeating every default.
import { classicDesign, themes, withTheme } from "./post.ts";
import type { Design, SectionKey, SectionStyle, Theme } from "./post.ts";

type Styles = Partial<Record<SectionKey, Partial<SectionStyle>>>;
type Changes = Partial<Omit<Design, "styles" | "decor" | "page" | "list" | "stats" | "emphasisStyle" | "marker">> & {
  styles: Styles;
  /** Applied to every section first. */
  all?: Partial<SectionStyle>;
  decor?: Partial<Design["decor"]>;
  page?: Partial<Design["page"]>;
  list?: Partial<Design["list"]>;
  stats?: Partial<Design["stats"]>;
  emphasisStyle?: Partial<Design["emphasisStyle"]>;
};
export function makeDesign(scheme: Theme, changes: Changes): Design {
  const base = classicDesign(themes[0]),
    { all, ...rest } = changes;
  const styles = Object.fromEntries(
    Object.entries(base.styles).map(([key, style]) => [
      key,
      { ...style, before: 0, after: 0, italic: false, letterSpacing: 0, ...all, ...changes.styles[key as SectionKey] },
    ]),
  ) as Design["styles"];
  return withTheme(
    {
      ...base,
      linkFonts: false,
      offsetY: 0,
      texture: { on: false, intensity: 30 },
      ...rest,
      styles,
      // Only the original designs mark their headline.
      marker: { ...base.marker, on: false },
      decor: { ...base.decor, ...changes.decor },
      page: { ...base.page, ...changes.page },
      list: { ...base.list, ...changes.list },
      stats: { ...base.stats, ...changes.stats },
      emphasisStyle: { ...base.emphasisStyle, inherit: false, letterSpacing: 0, ...changes.emphasisStyle },
    },
    scheme,
  );
}
export const scheme = (
  id: string,
  name: string,
  [background, ink, accent, marker, signature = accent]: string[],
): Theme => ({ id, name, background, ink, accent, marker, signature });
