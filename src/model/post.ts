// The post model: what is saved, what templates contain and how links behave.
import { fitFace } from "../canvas/font-list.ts";
import type { SignMode } from "./kit.ts";
import type { PlatformId } from "./platforms.ts";
import { defaultIconStyle, networks } from "./social.ts";
import type { Handle, IconStyle, Network, SignPlatform } from "./social.ts";

export type SectionKey =
  | "title"
  | "intro"
  | "body"
  | "closing"
  | "handle"
  | "category"
  | "items"
  | "author"
  | "note"
  | "value"
  | "label"
  | "detail";
export type Align = "left" | "center" | "right";
export type SectionStyle = {
  font: string;
  size: number;
  weight: number;
  italic: boolean;
  color: string;
  letterSpacing: number;
  lineHeight: number;
  align: Align;
  before: number;
  after: number;
  uppercase: boolean;
};
/** Type for *emphasised* words; sizes are those used within the body. */
export type EmphasisStyle = Pick<
  SectionStyle,
  "font" | "size" | "weight" | "italic" | "letterSpacing"
> & {
  /** Follow the surrounding text, in bold italic, and ignore the rest. */
  inherit: boolean;
};
export type Marker = {
  on: boolean;
  color: string;
  /** 0–100 */
  opacity: number;
  /** Stroke height as a percentage of the text size. */
  thickness: number;
  /** Vertical shift as a percentage of the text size; positive moves down. */
  offset: number;
  /** Pixels the stroke continues past each end of the headline. */
  extend: number;
};
/** Which content a design draws, and in what order; see kinds in templates.ts. */
export type Kind =
  | "classic"
  | "minimal"
  | "bold"
  | "discovery"
  | "notebook"
  | "editorial"
  | "numbers";
export type Decor = {
  /** Lines, icons and marks that belong to the design, not to the text. */
  color: string;
  /** Logo, name and username above the text. */
  author: boolean;
  /** Oversized opening quotation mark. */
  quote: boolean;
  separator: boolean;
  /** Filled label behind the category. */
  pill: boolean;
  icon: IconName;
  /** A logo on its own in a top corner. */
  logo: "none" | "left" | "right";
};
export const iconNames = ["none", "bulb", "book", "star", "clock", "coin", "leaf"] as const;
export type IconName = (typeof iconNames)[number];
export type Page = {
  rules: boolean;
  /** Distance between rules; text sits on them. */
  spacing: number;
  color: string;
  /** 0–100 */
  opacity: number;
  margin: boolean;
};
export type ListKind = "check" | "bullet" | "number";
export type StatLayout = "stack" | "columns" | "single" | "compare";
export type Design = {
  kind: Kind;
  anchor: "top" | "center" | "bottom";
  /** Keeps the signature at the foot of the picture, away from the text. */
  footer: boolean;
  decor: Decor;
  page: Page;
  list: { kind: ListKind; color: string };
  stats: { layout: StatLayout; dividers: boolean };
  styles: Record<SectionKey, SectionStyle>;
  /** Emphasis colour. */
  emphasis: string;
  emphasisStyle: EmphasisStyle;
  marker: Marker;
  background: string;
  texture: { on: boolean; intensity: number };
  padX: number;
  padY: number;
  /** Moves the centred content; positive is down. */
  offsetY: number;
  paragraphGap: number;
  linkFonts: boolean;
  linkSizes: boolean;
  smartFit: boolean;
};
export type Item = { text: string; done: boolean };
export type Stat = {
  prefix: string;
  value: string;
  suffix: string;
  label: string;
  detail: string;
};
export type Content = {
  title: string;
  /** Optional; drawn between the headline and the body. */
  intro: string;
  body: string;
  closing: string;
  category: string;
  author: string;
  source: string;
  date: string;
  pageNumber: string;
  items: Item[];
  statistics: Stat[];
  /** Captions of a before-and-after comparison. */
  before: string;
  after: string;
};
export type Post = Design & Content & {
  /** Your own username, used when signPlatform is "custom". */
  handle: string;
  /** Independent of the output format, unless it is "auto". */
  signPlatform: SignPlatform;
  /** The icon beside your own username. */
  signIcon: "auto" | Handle;
  signMode: SignMode;
  signText: string;
  /** The icons of a multi-platform signature, in order. */
  signIcons: Network[];
  iconStyle: IconStyle;
  platform: PlatformId;
  width: number;
  height: number;
  /** Keeps text out of the areas the platform covers. */
  fitSafe: boolean;
  /** Built-in theme id or custom template id. */
  template: string;
};
export type Template = { id: string; name: string; design: Design };

export const WIDTH = 1080;
/** Designs are 1080 units wide; other widths scale the whole picture. */
export const unitHeight = (post: Pick<Post, "width" | "height">) =>
  post.width === WIDTH ? post.height : (post.height * WIDTH) / post.width;
export const MAX_ITEMS = 12;
export const MAX_STATS = 4;
export const sectionKeys: SectionKey[] = [
  "title",
  "intro",
  "body",
  "closing",
  "handle",
  "category",
  "items",
  "author",
  "note",
  "value",
  "label",
  "detail",
];
export const linkedKeys: SectionKey[] = ["title", "intro", "body", "closing", "items"];
const HEADLINE_INK = "#171717";

export type Theme = {
  id: string;
  name: string;
  background: string;
  ink: string;
  accent: string;
  signature: string;
  marker: string;
};
export const themes: Theme[] = [
  {
    id: "paper",
    name: "Paper",
    background: "#FCF3E6",
    ink: "#24211E",
    accent: "#006D68",
    signature: "#007A78",
    marker: "#DFFF32",
  },
  {
    id: "lagoon",
    name: "Lagoon",
    background: "#004C49",
    ink: "#FFFCF0",
    accent: "#DDFF48",
    signature: "#DDFF48",
    marker: "#D9FF38",
  },
  {
    id: "blush",
    name: "Blush",
    background: "#FFE7DB",
    ink: "#462329",
    accent: "#9B3643",
    signature: "#9B3643",
    marker: "#FFB090",
  },
  {
    id: "midnight",
    name: "Midnight",
    background: "#17223C",
    ink: "#FFF8EF",
    accent: "#A9D6FF",
    signature: "#A9D6FF",
    marker: "#BBCEFF",
  },
];

const base = {
  font: "Lora",
  weight: 400,
  italic: false,
  letterSpacing: 0,
  align: "left" as Align,
  before: 0,
  after: 0,
  uppercase: false,
};
/** Sections the original templates never draw, ready for the others to adapt. */
const quiet = { ...base, color: "", lineHeight: 1.35 };
const extraStyles = {
  category: { ...quiet, size: 32, weight: 600, after: 36 },
  items: { ...quiet, size: 52 },
  author: { ...quiet, size: 36, before: 30 },
  note: { ...quiet, size: 28, before: 30 },
  value: { ...quiet, size: 150, weight: 700, lineHeight: 1.05 },
  label: { ...quiet, size: 44, weight: 500 },
  detail: { ...quiet, size: 32 },
};
/** Recolours a design without touching its typography or spacing. */
export function withTheme<T extends Design>(design: T, theme: Theme): T {
  const s = design.styles;
  return {
    ...design,
    background: theme.background,
    emphasis: theme.accent,
    marker: { ...design.marker, color: theme.marker },
    styles: {
      title: {
        ...s.title,
        color: design.marker.on ? HEADLINE_INK : theme.ink,
      },
      intro: { ...s.intro, color: theme.ink },
      body: { ...s.body, color: theme.ink },
      closing: { ...s.closing, color: theme.ink },
      handle: { ...s.handle, color: theme.signature },
      category: { ...s.category, color: theme.accent },
      items: { ...s.items, color: theme.ink },
      author: { ...s.author, color: theme.ink },
      note: { ...s.note, color: theme.ink },
      value: { ...s.value, color: theme.accent },
      label: { ...s.label, color: theme.ink },
      detail: { ...s.detail, color: theme.ink },
    },
    decor: { ...design.decor, color: theme.accent },
    list: { ...design.list, color: theme.accent },
  };
}
/** One family throughout; also the starting point for version 1 drafts. */
export function classicDesign(theme: Theme): Design {
  return withTheme(
    {
      kind: "classic",
      anchor: "center",
      footer: false,
      decor: {
        color: "",
        author: false,
        quote: false,
        separator: false,
        pill: false,
        icon: "none",
        logo: "none",
      },
      page: { rules: false, spacing: 84, color: "#7FA3B5", opacity: 45, margin: false },
      list: { kind: "check", color: "" },
      stats: { layout: "stack", dividers: true },
      styles: {
        ...extraStyles,
        title: {
          ...base,
          size: 88,
          weight: 700,
          color: "",
          lineHeight: 1.15,
          after: 22,
        },
        intro: { ...base, size: 51, color: "", lineHeight: 1.35, after: 63 },
        body: {
          ...base,
          size: 60,
          weight: 500,
          color: "",
          lineHeight: 1.35,
          // Keeps the longest example question on one line at full size.
          letterSpacing: -1,
        },
        closing: {
          ...base,
          size: 65,
          weight: 700,
          italic: true,
          color: "",
          lineHeight: 1.3,
          before: 78,
        },
        handle: {
          ...base,
          font: "DM Sans",
          size: 38,
          weight: 500,
          color: "",
          lineHeight: 1.35,
          before: 26,
        },
      },
      emphasis: "",
      emphasisStyle: {
        inherit: true,
        font: "Lora",
        size: 60,
        weight: 700,
        italic: true,
        letterSpacing: -1,
      },
      marker: {
        on: true,
        color: "",
        opacity: 96,
        thickness: 126,
        offset: 4,
        extend: 38,
      },
      background: "",
      texture: { on: true, intensity: 50 },
      padX: 88,
      padY: 80,
      offsetY: 20,
      paragraphGap: 45,
      linkFonts: true,
      linkSizes: false,
      smartFit: true,
    },
    theme,
  );
}
export function themeDesign(theme: Theme): Design {
  const design = classicDesign(theme);
  if (theme.id !== "paper") return design;
  const { title, closing } = design.styles;
  return {
    ...design,
    styles: {
      ...design.styles,
      title: {
        ...title,
        font: "Merriweather",
        size: 84,
        letterSpacing: -0.3,
        before: 4.8,
        after: 21.8,
      },
      closing: {
        ...closing,
        font: "Source Serif 4",
        size: 69,
        letterSpacing: -2.9,
        lineHeight: 1.21,
        after: 1,
      },
    },
    emphasisStyle: {
      inherit: false,
      font: "Source Serif 4",
      size: 60,
      weight: 700,
      italic: true,
      letterSpacing: -1.6,
    },
    // Linking would replace this mix with a single family.
    linkFonts: false,
  };
}
export const noContent: Content = {
  title: "",
  intro: "",
  body: "",
  closing: "",
  category: "",
  author: "",
  source: "",
  date: "",
  pageNumber: "",
  items: [],
  statistics: [],
  before: "Before",
  after: "After",
};
export const initial: Post = {
  ...themeDesign(themes[0]),
  ...noContent,
  title: "Before 2027 begins,",
  intro: "take a moment and ask yourself:",
  body: "What should I *stop* doing?\n\nWhat should I *continue* doing?\n\nWhat should I finally *start* doing?",
  closing: "Be honest with yourself.",
  handle: "@nigute.guides",
  signPlatform: "auto",
  signIcon: "auto",
  signMode: "username",
  signText: "",
  signIcons: [...networks],
  iconStyle: defaultIconStyle,
  platform: "instagram-portrait",
  width: 1080,
  height: 1350,
  fitSafe: false,
  template: "paper",
};

/** Edits one section and carries linked properties over to its siblings. */
export function editSection<T extends Design>(
  design: T,
  key: SectionKey,
  patch: Partial<SectionStyle>,
): T {
  const styles = {
    ...design.styles,
    [key]: fitFace({ ...design.styles[key], ...patch }),
  };
  if (linkedKeys.includes(key))
    for (const other of linkedKeys) {
      if (other === key) continue;
      if (design.linkFonts && patch.font !== undefined)
        styles[other] = fitFace({ ...styles[other], font: patch.font });
      if (design.linkSizes && patch.size !== undefined)
        styles[other] = { ...styles[other], size: patch.size };
    }
  return { ...design, styles };
}
/**
 * Restores one section, leaving a shared (linked) text size as it is. A
 * template that mixes fonts also ends font linking, so siblings keep theirs.
 */
export function resetSection<T extends Design>(
  design: T,
  key: SectionKey,
  defaults: Design,
): T {
  const patch = { ...defaults.styles[key] };
  if (design.linkSizes && linkedKeys.includes(key))
    patch.size = design.styles[key].size;
  const linkFonts =
    design.linkFonts && (defaults.linkFonts || !linkedKeys.includes(key));
  return editSection({ ...design, linkFonts }, key, patch);
}
/** How emphasised words look inside a section. */
export function emphasisIn(design: Design, key: SectionKey): SectionStyle {
  const s = design.styles[key],
    { inherit, ...own } = design.emphasisStyle;
  if (inherit)
    return fitFace({ ...s, weight: Math.max(700, s.weight), italic: true });
  // Outside the body, emphasis keeps its proportion to the text around it.
  const ratio = s.size / design.styles.body.size;
  return {
    ...s,
    ...own,
    size: own.size * ratio,
    letterSpacing: own.letterSpacing * ratio,
  };
}
export function editEmphasis<T extends Design>(
  design: T,
  patch: Partial<EmphasisStyle>,
): T {
  return {
    ...design,
    emphasisStyle: fitFace({ ...design.emphasisStyle, ...patch }),
  };
}
/** Turning inheritance off starts from the look it had, so nothing jumps. */
export function setEmphasisInherit<T extends Design>(design: T, on: boolean): T {
  if (on) return editEmphasis(design, { inherit: true });
  const { font, size, weight, italic, letterSpacing } = emphasisIn(design, "body");
  return editEmphasis(design, {
    inherit: false, font, size, weight, italic, letterSpacing,
  });
}
export function setLinkFonts<T extends Design>(design: T, on: boolean): T {
  const next = { ...design, linkFonts: on };
  return on
    ? editSection(next, "title", { font: design.styles.title.font })
    : next;
}
export function setLinkSizes<T extends Design>(design: T, on: boolean): T {
  const next = { ...design, linkSizes: on };
  return on ? editSection(next, "body", { size: design.styles.body.size }) : next;
}
/** Toggles the headline marker, keeping an untouched headline colour legible. */
export function setMarker<T extends Design>(design: T, on: boolean): T {
  const { title, body } = design.styles;
  const from = on ? body.color : HEADLINE_INK,
    to = on ? HEADLINE_INK : body.color;
  const next = { ...design, marker: { ...design.marker, on } };
  return title.color.toLowerCase() === from.toLowerCase()
    ? editSection(next, "title", { color: to })
    : next;
}
const contentKeys = Object.keys(noContent) as (keyof Content)[];
export const contentOf = (post: Post) =>
  Object.fromEntries(contentKeys.map((k) => [k, post[k]])) as Content;
export function designOf(post: Post): Design {
  const design: Partial<Post> = { ...post };
  for (const key of [
    ...contentKeys,
    "handle", "signPlatform", "signIcon", "signMode", "signText", "signIcons", "iconStyle",
    "platform", "width", "height", "fitSafe", "template",
  ] as const)
    delete design[key];
  return design as Design;
}
export const limits = {
  size: [16, 320],
  letterSpacing: [-12, 20],
  lineHeight: [0.8, 2.5],
  space: [0, 300],
  padX: [0, 300],
  padY: [0, 400],
  offsetY: [-300, 300],
  paragraphGap: [0, 200],
  opacity: [10, 100],
  thickness: [20, 180],
  offset: [-60, 60],
  extend: [0, 90],
  intensity: [0, 100],
  spacing: [40, 160],
} as const satisfies Record<string, readonly [number, number]>;

export const statLayouts: [StatLayout, string][] = [
  ["stack", "Stacked"],
  ["columns", "Two columns"],
  ["single", "One large number"],
  ["compare", "Before and after"],
];
export const listKinds: [ListKind, string][] = [
  ["check", "Checklist"],
  ["bullet", "Bullet points"],
  ["number", "Numbered list"],
];
