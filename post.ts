// The post model: what is saved, what templates contain and how links behave.
import { fitFace, weightNames } from "./font-list.ts";

export type SectionKey = "title" | "intro" | "body" | "closing" | "handle";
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
export type Design = {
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
export type Post = Design & {
  title: string;
  /** Optional; drawn between the headline and the body. */
  intro: string;
  body: string;
  closing: string;
  handle: string;
  height: number;
  /** Built-in theme id or custom template id. */
  template: string;
};
export type Template = { id: string; name: string; design: Design };

export const WIDTH = 1080;
export const HEIGHTS = [1350, 1080, 1920];
export const sectionKeys: SectionKey[] = [
  "title",
  "intro",
  "body",
  "closing",
  "handle",
];
export const linkedKeys: SectionKey[] = ["title", "intro", "body", "closing"];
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
    },
  };
}
/** One family throughout; also the starting point for version 1 drafts. */
function classicDesign(theme: Theme): Design {
  return withTheme(
    {
      styles: {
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
        font: "Merriweather Display",
        weight: 900,
        letterSpacing: -0.8,
        before: 1,
        after: 21,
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
export const initial: Post = {
  ...themeDesign(themes[0]),
  title: "Before 2027 begins,",
  intro: "take a moment and ask yourself:",
  body: "What should I *stop* doing?\n\nWhat should I *continue* doing?\n\nWhat should I finally *start* doing?",
  closing: "Be honest with yourself.",
  handle: "@nigute.guides",
  height: 1350,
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
export function designOf(post: Post): Design {
  const { title, intro, body, closing, handle, height, template, ...design } = post;
  return design;
}

type Loose = Record<string, unknown>;
const obj = (v: unknown): Loose =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Loose) : {};
const num = (v: unknown, fallback: number, min: number, max: number) =>
  typeof v === "number" && Number.isFinite(v)
    ? Math.min(max, Math.max(min, v))
    : fallback;
const bool = (v: unknown, fallback: boolean) =>
  typeof v === "boolean" ? v : fallback;
const str = (v: unknown, fallback: string) =>
  typeof v === "string" ? v : fallback;
const hex = (v: unknown, fallback: string) =>
  typeof v === "string" && /^#[\da-f]{6}$/i.test(v) ? v : fallback;

export const limits = {
  size: [16, 200],
  letterSpacing: [-5, 20],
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
} as const satisfies Record<string, readonly [number, number]>;

const family = (v: unknown, fallback: string) =>
  str(v, fallback).replace(/["\\;]/g, "") || fallback;
const weightOf = (v: unknown, fallback: number) =>
  typeof v === "number" && Object.hasOwn(weightNames, v) ? v : fallback;

/** Fills gaps and clamps bad values so any stored design is safe to render. */
export function normalizeDesign(value: unknown, d: Design): Design {
  const v = obj(value),
    styles = obj(v.styles),
    m = obj(v.marker),
    t = obj(v.texture);
  const section = (key: SectionKey, f = d.styles[key]): SectionStyle => {
    const s = obj(styles[key]);
    return fitFace({
      font: family(s.font, f.font),
      size: num(s.size, f.size, ...limits.size),
      weight: weightOf(s.weight, f.weight),
      italic: bool(s.italic, f.italic),
      color: hex(s.color, f.color),
      letterSpacing: num(s.letterSpacing, f.letterSpacing, ...limits.letterSpacing),
      lineHeight: num(s.lineHeight, f.lineHeight, ...limits.lineHeight),
      align: (["left", "center", "right"] as unknown[]).includes(s.align)
        ? (s.align as Align)
        : f.align,
      before: num(s.before, f.before, ...limits.space),
      after: num(s.after, f.after, ...limits.space),
    });
  };
  const body = section("body");
  // Designs saved before emphasis had its own type followed the body.
  const e = obj(v.emphasisStyle),
    own = v.emphasisStyle ? d.emphasisStyle : { ...body, weight: 700, italic: true };
  return {
    styles: {
      title: section("title"),
      // Designs saved before introductions existed get one matching their body.
      intro: section("intro", {
        ...d.styles.intro,
        font: body.font,
        color: body.color,
        align: body.align,
        size: v.linkSizes === true ? body.size : Math.round(body.size * 0.85),
      }),
      body,
      closing: section("closing"),
      handle: section("handle"),
    },
    emphasis: hex(v.emphasis, d.emphasis),
    emphasisStyle: fitFace({
      inherit: v.emphasisStyle ? bool(e.inherit, d.emphasisStyle.inherit) : true,
      font: family(e.font, own.font),
      size: num(e.size, own.size, ...limits.size),
      weight: weightOf(e.weight, own.weight),
      italic: bool(e.italic, own.italic),
      letterSpacing: num(e.letterSpacing, own.letterSpacing, ...limits.letterSpacing),
    }),
    marker: {
      on: bool(m.on, d.marker.on),
      color: hex(m.color, d.marker.color),
      opacity: num(m.opacity, d.marker.opacity, ...limits.opacity),
      thickness: num(m.thickness, d.marker.thickness, ...limits.thickness),
      offset: num(m.offset, d.marker.offset, ...limits.offset),
      extend: num(m.extend, d.marker.extend, ...limits.extend),
    },
    background: hex(v.background, d.background),
    texture: {
      on: bool(t.on, d.texture.on),
      intensity: num(t.intensity, d.texture.intensity, ...limits.intensity),
    },
    padX: num(v.padX, d.padX, ...limits.padX),
    padY: num(v.padY, d.padY, ...limits.padY),
    // Designs saved before this setting existed were exactly centred.
    offsetY: num(v.offsetY, 0, ...limits.offsetY),
    paragraphGap: num(v.paragraphGap, d.paragraphGap, ...limits.paragraphGap),
    linkFonts: bool(v.linkFonts, d.linkFonts),
    linkSizes: bool(v.linkSizes, d.linkSizes),
    smartFit: bool(v.smartFit, d.smartFit),
  };
}
function content(v: Loose) {
  return {
    title: str(v.title, initial.title),
    // Never guessed from the body: older posts simply have none.
    intro: str(v.intro, ""),
    body: str(v.body, initial.body),
    closing: str(v.closing, initial.closing),
    handle: str(v.handle, initial.handle),
    height: HEIGHTS.includes(v.height as number)
      ? (v.height as number)
      : initial.height,
  };
}
export function normalizePost(value: unknown): Post {
  const v = obj(value),
    template = str(v.template, "paper"),
    theme = themes.find((t) => t.id === template) ?? themes[0];
  return {
    ...normalizeDesign(v, themeDesign(theme)),
    ...content(v),
    template,
  };
}
/**
 * Converts a version 1 draft. Text, theme and format always carry over. Style
 * values the user had changed are kept; untouched ones get the new defaults.
 */
export function migrateV1(value: unknown): Post {
  const v = obj(value),
    theme = themes[v.theme as number] ?? themes[0];
  // The mixed Paper fonts are tuned for each other, not for a chosen family.
  const chosen = typeof v.font === "string" && v.font !== "Georgia";
  let post: Post = {
    ...(chosen ? classicDesign(theme) : themeDesign(theme)),
    ...content(v),
    template: theme.id,
  };
  if (chosen) post = editSection(post, "title", { font: v.font as string });
  if (typeof v.size === "number" && v.size !== 60) {
    const size = num(v.size, 60, 30, 90);
    for (const [key, ratio] of [
      ["title", 1.45],
      ["intro", 0.85],
      ["body", 1],
      ["closing", 1.04],
      ["handle", 0.58],
    ] as const)
      post = editSection(post, key, { size: Math.round(size * ratio) });
    post = editEmphasis(post, { size });
  }
  if (v.center === true)
    for (const key of sectionKeys)
      post = editSection(post, key, { align: "center" });
  if (v.marker === false) post = setMarker(post, false);
  if (v.grain === false)
    post = { ...post, texture: { ...post.texture, on: false } };
  return normalizePost(post);
}
