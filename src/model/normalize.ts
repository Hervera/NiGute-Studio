// Makes anything read from storage safe to render, and upgrades old drafts.
import { fitFace, weightNames } from "../canvas/font-list.ts";
import { signModes } from "./kit.ts";
import { customSize, platformIds, platformOf } from "./platforms.ts";
import {
  classicDesign,
  editEmphasis,
  editSection,
  iconNames,
  initial,
  limits,
  MAX_ITEMS,
  MAX_STATS,
  noContent,
  setMarker,
  themeDesign,
  themes,
} from "./post.ts";
import type { Align, Content, Design, Post, SectionKey, SectionStyle, Template } from "./post.ts";
import { defaultIconStyle, handleIds, iconAligns, iconInks, iconLimits, networks, signPlatforms } from "./social.ts";
import type { IconStyle } from "./social.ts";
import { kinds, templateFor, templates } from "./templates.ts";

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

const oneOf = <T,>(v: unknown, list: readonly T[], fallback: T) =>
  list.includes(v as T) ? (v as T) : fallback;
const family = (v: unknown, fallback: string) =>
  str(v, fallback).replace(/["\\;]/g, "") || fallback;
const weightOf = (v: unknown, fallback: number) =>
  typeof v === "number" && Object.hasOwn(weightNames, v) ? v : fallback;

/** Fills gaps and clamps bad values so any stored design is safe to render. */
export function normalizeDesign(value: unknown, fallback: Design): Design {
  const v = obj(value),
    // Designs saved before other layouts existed are all classic ones.
    kind = oneOf(v.kind, Object.keys(kinds) as Design["kind"][], "classic"),
    d =
      kind === fallback.kind
        ? fallback
        : (templates.find((t) => t.design.kind === kind) ?? templates[0]).design,
    decor = obj(v.decor),
    page = obj(v.page),
    list = obj(v.list),
    stats = obj(v.stats),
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
      align: oneOf<Align>(s.align, ["left", "center", "right"], f.align),
      before: num(s.before, f.before, ...limits.space),
      after: num(s.after, f.after, ...limits.space),
      uppercase: bool(s.uppercase, f.uppercase),
    });
  };
  const body = section("body");
  // Designs saved before emphasis had its own type followed the body.
  const e = obj(v.emphasisStyle),
    own = v.emphasisStyle ? d.emphasisStyle : { ...body, weight: 700, italic: true };
  return {
    kind,
    anchor: oneOf(v.anchor, ["top", "center", "bottom"] as const, d.anchor),
    footer: bool(v.footer, d.footer),
    decor: {
      color: hex(decor.color, d.decor.color),
      author: bool(decor.author, d.decor.author),
      quote: bool(decor.quote, d.decor.quote),
      separator: bool(decor.separator, d.decor.separator),
      pill: bool(decor.pill, d.decor.pill),
      icon: oneOf(decor.icon, iconNames, d.decor.icon),
      logo: oneOf(decor.logo, ["none", "left", "right"] as const, d.decor.logo),
    },
    page: {
      rules: bool(page.rules, d.page.rules),
      spacing: num(page.spacing, d.page.spacing, ...limits.spacing),
      color: hex(page.color, d.page.color),
      opacity: num(page.opacity, d.page.opacity, 0, 100),
      margin: bool(page.margin, d.page.margin),
    },
    list: {
      kind: oneOf(list.kind, ["check", "bullet", "number"] as const, d.list.kind),
      color: hex(list.color, d.list.color),
    },
    stats: {
      layout: oneOf(
        stats.layout,
        ["stack", "columns", "single", "compare"] as const,
        d.stats.layout,
      ),
      dividers: bool(stats.dividers, d.stats.dividers),
    },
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
      category: section("category"),
      items: section("items"),
      author: section("author"),
      note: section("note"),
      value: section("value"),
      label: section("label"),
      detail: section("detail"),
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
export const normalizeTemplate = (t: { id: string; name: string; design?: unknown }): Template => ({
  id: t.id,
  name: t.name,
  design: normalizeDesign(t.design, themeDesign(themes[0])),
});
/** Lists come from storage and from batch files, so shorthand is accepted. */
export const normalizeItems = (v: unknown): Content["items"] =>
  (Array.isArray(v) ? v : []).slice(0, MAX_ITEMS).map((item) => ({
    text: str(typeof item === "string" ? item : obj(item).text, ""),
    done: bool(obj(item).done, true),
  }));
export const normalizeStats = (v: unknown): Content["statistics"] =>
  (Array.isArray(v) ? v : []).slice(0, MAX_STATS).map((stat) => {
    const s = obj(stat),
      text = (key: string) =>
        typeof s[key] === "number" ? String(s[key]) : str(s[key], "");
    return {
      prefix: text("prefix"),
      value: text("value"),
      suffix: text("suffix"),
      label: text("label"),
      detail: text("detail"),
    };
  });
function iconStyle(value: unknown): IconStyle {
  const v = obj(value),
    d = defaultIconStyle;
  return {
    ink: oneOf(v.ink, iconInks.map(([id]) => id), d.ink),
    color: hex(v.color, d.color),
    size: num(v.size, d.size, ...iconLimits.size),
    gap: num(v.gap, d.gap, ...iconLimits.gap),
    between: num(v.between, d.between, ...iconLimits.between),
    align: oneOf(v.align, iconAligns.map(([id]) => id), d.align),
    opacity: num(v.opacity, d.opacity, ...iconLimits.opacity),
  };
}
function content(v: Loose) {
  const old = platformIds.find((id) => platformOf(id).height === v.height),
    platform = oneOf(v.platform, platformIds, old ?? initial.platform),
    preset = platformOf(platform),
    side = (value: unknown, fallback: number) =>
      platform === "custom" ? Math.round(num(value, fallback, ...customSize)) : fallback;
  return {
    ...noContent,
    title: str(v.title, initial.title),
    // Never guessed from the body: older posts simply have none.
    intro: str(v.intro, ""),
    body: str(v.body, initial.body),
    closing: str(v.closing, initial.closing),
    category: str(v.category, ""),
    author: str(v.author, ""),
    source: str(v.source, ""),
    date: str(v.date, ""),
    pageNumber: str(v.pageNumber, ""),
    items: normalizeItems(v.items),
    statistics: normalizeStats(v.statistics),
    before: str(v.before, noContent.before),
    after: str(v.after, noContent.after),
    handle: str(v.handle, initial.handle),
    // Older drafts said only whether to follow the platform, and the oldest
    // nothing at all. Those keep the signature they were saved with.
    signPlatform: oneOf(v.signPlatform, signPlatforms, v.autoHandle === true ? "auto" : "custom"),
    signIcon: oneOf(v.signIcon, ["auto", ...handleIds] as const, "auto"),
    signMode: oneOf(v.signMode, signModes.map(([id]) => id), "username"),
    signText: str(v.signText, ""),
    signIcons: Array.isArray(v.signIcons)
      ? [...new Set(v.signIcons)].filter((id) => networks.includes(id))
      : [...networks],
    iconStyle: iconStyle(v.iconStyle),
    platform,
    width: side(v.width, preset.width),
    height: side(v.height, preset.height),
    fitSafe: bool(v.fitSafe, false),
  };
}
export function normalizePost(value: unknown): Post {
  const v = obj(value),
    template = str(v.template, "paper");
  return {
    ...normalizeDesign(v, templateFor(template).design),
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
    for (const key of ["title", "intro", "body", "closing", "handle"] as const)
      post = editSection(post, key, { align: "center" });
  if (v.marker === false) post = setMarker(post, false);
  if (v.grain === false)
    post = { ...post, texture: { ...post.texture, on: false } };
  return normalizePost(post);
}
