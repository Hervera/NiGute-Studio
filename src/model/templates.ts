// The template registry. A kind says which content a design draws and in what
// order; the layout, rendering and controls are shared by all of them.
import {
  editorialKind,
  notebookKind,
  numbersKind,
  richTemplates,
} from "./designs-rich.ts";
import {
  boldKind,
  discoveryKind,
  minimalKind,
  simpleTemplates,
} from "./designs-simple.ts";
import { hasWords } from "../canvas/measure.ts";
import { platformIds } from "./platforms.ts";
import type { PlatformId } from "./platforms.ts";
import { contentOf, initial, noContent, themeDesign, themes, withTheme } from "./post.ts";
import type { Content, Design, Kind, Post, Theme } from "./post.ts";

/** A step in the flow of a design, from top to bottom. */
export type Slot =
  | "title"
  | "intro"
  | "body"
  | "closing"
  | "handle"
  | "category"
  | "items"
  | "author"
  | "note"
  | "stats"
  | "date"
  | "byline"
  | "icon"
  | "quote"
  | "separator";
export type Field = Exclude<keyof Content, "before" | "after">;
export type KindInfo = {
  flow: Slot[];
  /** Editable fields in order, with their labels. */
  fields: Partial<Record<Field, string>>;
  /** Colour choices that keep the typography. */
  schemes: Theme[];
  /** The number of words the design reads best with. */
  words?: [number, number];
};
export const kinds: Record<Kind, KindInfo> = {
  classic: {
    flow: ["title", "intro", "body", "closing", "handle"],
    fields: {
      title: "Headline",
      intro: "Introduction (optional)",
      body: "Body",
      closing: "Closing line",
    },
    schemes: themes,
  },
  minimal: minimalKind,
  bold: boldKind,
  discovery: discoveryKind,
  notebook: notebookKind,
  editorial: editorialKind,
  numbers: numbersKind,
};
export const kindOf = (design: Pick<Design, "kind">) => kinds[design.kind];

export const categories = [
  "Educational",
  "Inspirational",
  "Minimal",
  "Lists",
  "Statistics",
] as const;
export type Category = (typeof categories)[number];
export type TemplateInfo = {
  id: string;
  name: string;
  description: string;
  categories: Category[];
  design: Design;
  /** Shown in previews, and used only when asked for. */
  example: Content;
  formats: PlatformId[];
};
const classic = (theme: Theme, description: string, list: Category[]): TemplateInfo => ({
  id: theme.id,
  name: theme.name,
  description,
  categories: list,
  design: themeDesign(theme),
  example: contentOf(initial),
  formats: platformIds,
});
export const templates: TemplateInfo[] = [
  classic(themes[0], "Warm paper with a lime highlighter. For reflections and questions.", ["Inspirational"]),
  classic(themes[1], "Deep teal with lime accents. Calm and unmistakably NiGute.", ["Inspirational"]),
  classic(themes[2], "Soft blush with berry accents, for gentle personal posts.", ["Inspirational"]),
  classic(themes[3], "Navy with light blue accents, for quiet evening thoughts.", ["Inspirational"]),
  ...simpleTemplates,
  ...richTemplates,
];
export function templateFor(id: string): TemplateInfo {
  return templates.find((t) => t.id === id) ?? templates[0];
}
/** Changes the look and keeps every word, including fields it does not show. */
export const applyDesign = (post: Post, design: Design, id: string): Post => ({
  ...post,
  ...design,
  template: id,
});
export const applyScheme = (post: Post, scheme: Theme): Post => ({
  ...withTheme(post, scheme),
  template: themes.includes(scheme) ? scheme.id : post.template,
});

const filled = (value: Content[Field]) =>
  typeof value === "string"
    ? hasWords(value)
    : value.some((v) =>
        "text" in v
          ? hasWords(v.text)
          : hasWords(v.prefix + v.value + v.suffix) || hasWords(v.label) || hasWords(v.detail),
      );
/** Fields that hold content the current design does not draw. */
export const hiddenFields = (post: Post) =>
  (Object.keys(noContent) as (keyof Content)[]).filter(
    (key): key is Field =>
      key !== "before" && key !== "after" && !(key in kindOf(post).fields) && filled(post[key]),
  );
export const hasContent = (post: Post) =>
  (Object.keys(kindOf(post).fields) as Field[]).some((key) => filled(post[key]));
