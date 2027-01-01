import { fitFace } from "./font-list.ts";
import { captionStyle, drawnText, shownItems, shownStats, valueOf } from "../model/content.ts";
import { iconInk } from "./contrast.ts";
import { fontSpec } from "./fonts.ts";
import { defaultKit, logoImage, signature, usernameFor } from "../model/kit.ts";
import { tokenize, verticalMetrics } from "./measure.ts";
import type { Fragment, Measurer, Token } from "./measure.ts";
import { safeMargins } from "../model/platforms.ts";
import { emphasisIn, linkedKeys, sectionKeys, unitHeight, WIDTH } from "../model/post.ts";
import type { Align, IconName, Post, SectionKey, SectionStyle } from "../model/post.ts";
import type { Handle } from "../model/social.ts";
import { kindOf } from "../model/templates.ts";
import type { Slot } from "../model/templates.ts";

export type PlacedFragment = Fragment & { x: number };
export type Line = {
  section: SectionKey;
  x: number;
  width: number;
  baseline: number;
  size: number;
  parts: PlacedFragment[];
  /** Replaces the section colour, as on a filled label. */
  color?: string;
};
/** Artwork placed with the text. y is the top, or the baseline of a glyph. */
export type Shape = { x: number; y: number; color: string; seed?: number } & (
  | { type: "rule"; width: number; height: number }
  | { type: "pill"; width: number; height: number }
  | { type: "glyph"; text: string; font: string }
  | { type: "check" | "box" | "bullet"; size: number }
  | { type: "underline"; width: number; size: number }
  | { type: "icon"; name: IconName | "arrow"; size: number }
  | { type: "logo"; width: number; height: number; round: boolean }
  | { type: "social"; network: Handle; size: number; opacity: number }
);
export type Box = { x: number; y: number; width: number; height: number };
export type Layout = {
  lines: Line[];
  shapes: Shape[];
  /** Notebook rules: where one falls, and the distance between them. */
  grid?: { at: number; spacing: number };
  height: number;
  /** Around the signature; absent when nothing is drawn. */
  signature?: Box;
  /** Rendered text sizes after smart-fit. */
  sizes: Record<SectionKey, number>;
  fitted: boolean;
  /** "padding" still exports; "canvas" means something would be cut off. */
  overflow: "none" | "padding" | "canvas";
  /** Set when only a signature icon or logo is cut off, and no text. */
  artworkCut?: boolean;
  /** Which edges the overflow is at. */
  sides: { x: boolean; y: boolean };
};
type Scales = Record<SectionKey, number>;

const MIN_WRAP_SCALE = 0.88;
const MIN_BODY_SIZE = 26;
const MIN_NAME_SCALE = 0.75;
/** Height of capitals and figures, by which icons line up with text. */
const CAPS = 0.7;
/** Clear space between a signature and the page number beside it. */
const FOOT_GAP = 32;
const words = (line: Token[]) => line.filter((t) => !t.space).length;
const widthOf = (line: Token[]) => line.reduce((w, t) => w + t.width, 0);
const isOrphan = (lines: Token[][], maxWidth: number) =>
  lines.length > 1 &&
  words(lines.at(-1)!) === 1 &&
  widthOf(lines.at(-1)!) < maxWidth * 0.4;

function trimEnd(line: Token[]) {
  while (line.at(-1)?.space) line.pop();
  return line;
}
export function wrap(tokens: Token[], maxWidth: number): Token[][] {
  const lines: Token[][] = [];
  let line: Token[] = [],
    width = 0;
  for (const t of tokens) {
    if (!t.space && line.length && width + t.width > maxWidth) {
      lines.push(trimEnd(line));
      line = [];
      width = 0;
    }
    if (t.space && !line.length) continue;
    line.push(t);
    width += t.width;
  }
  if (trimEnd(line).length) lines.push(line);
  return lines;
}
/** Gives a lone last word company by moving one word down to join it. */
export function avoidOrphan(lines: Token[][], maxWidth: number): Token[][] {
  if (!isOrphan(lines, maxWidth)) return lines;
  const before = lines.at(-2)!,
    last = lines.at(-1)!;
  if (words(before) < 3) return lines;
  const at = before.length - 2; // [..., space, word]
  if (!before[at].space) return lines;
  const joined = [before[at + 1], before[at], ...last];
  if (widthOf(joined) > maxWidth) return lines;
  return [...lines.slice(0, -2), trimEnd(before.slice(0, at)), joined];
}

/** The area a line really inks, which can pass its measured box. */
function inkBox(c: Measurer, line: Line) {
  const box = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity };
  for (const part of line.parts) {
    c.font = part.font;
    const m = c.measureText(part.text);
    // Letter spacing is added between glyphs, so it moves the right edge.
    const spread = part.width - m.width - part.spacing;
    box.left = Math.min(box.left, part.x - (m.actualBoundingBoxLeft ?? 0));
    box.right = Math.max(
      box.right,
      part.x + (m.actualBoundingBoxRight ?? m.width) + spread,
    );
    box.top = Math.min(
      box.top,
      line.baseline - (m.actualBoundingBoxAscent ?? line.size * 0.75),
    );
    box.bottom = Math.max(
      box.bottom,
      line.baseline + (m.actualBoundingBoxDescent ?? line.size * 0.25),
    );
  }
  return box;
}
const same = (n: number) =>
  Object.fromEntries(sectionKeys.map((k) => [k, n])) as Scales;
function shapeBox(s: Shape): Box {
  const { x, y } = s;
  if (s.type === "glyph") {
    // Set on a baseline; the largest is the opening quotation mark.
    const size = parseFloat(s.font.match(/[\d.]+px/)![0]);
    return { x, y: y - size * 0.75, width: size * 0.5, height: size * 0.75 };
  }
  const size = "size" in s ? s.size : 0;
  return { x, y, width: "width" in s ? s.width : size, height: "height" in s ? s.height : size };
}
const lineBox = (l: Line): Box => ({
  x: l.x,
  y: l.baseline - l.size * 0.8,
  width: l.width,
  height: l.size * 1.05,
});
function around(boxes: Box[]): Box | undefined {
  if (!boxes.length) return;
  const x = Math.min(...boxes.map((b) => b.x)),
    y = Math.min(...boxes.map((b) => b.y));
  return {
    x,
    y,
    width: Math.max(...boxes.map((b) => b.x + b.width)) - x,
    height: Math.max(...boxes.map((b) => b.y + b.height)) - y,
  };
}
const meet = (a: Box, b: Box) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
const px = (n: number) => Math.round(n * 10) / 10;
const alignIn = (align: Align, free: number) =>
  align === "center" ? free / 2 : align === "right" ? free : 0;

/** What stands before the text of a signature: a logo or some icons. */
type Lead = {
  width: number;
  height: number;
  /** Space before the text. */
  gap: number;
  align: "top" | "middle" | "bottom" | "box";
  draw: (x: number, y: number) => void;
};
/** Where text goes when it does not simply fill the column. */
type Place = {
  x?: number;
  width?: number;
  align?: Align;
  /** Replaces the scaled section size. */
  size?: number;
  color?: string;
  style?: Partial<SectionStyle>;
};

export function layoutPost(c: Measurer, post: Post, kit = defaultKit): Layout {
  const H = unitHeight(post),
    { top: padTop, right: padRight, bottom: padBottom } = safeMargins(post, kit.zones),
    left = post.padX,
    maxWidth = WIDTH - left - padRight;
  const flow = kindOf(post).flow,
    sign = signature(post, kit),
    logo = logoImage(kit),
    logoRatio = logo ? logo.naturalWidth / logo.naturalHeight : 1,
    indent = (scale: number) => px(post.styles.items.size * scale) * 1.15;

  const rowsOf = (key: SectionKey, text: string, size: number, width: number, extra?: Partial<SectionStyle>) => {
    const own = fitFace({ ...post.styles[key], ...extra }),
      em = emphasisIn(post, key),
      style = { ...own, size },
      strong = { ...em, size: px((em.size * size) / own.size) };
    return wrap(tokenize(c, text, style, strong, width), width);
  };

  function compose(scales: Scales, spaceScale: number): Layout {
    const pitch = post.page.rules ? post.page.spacing * spaceScale : 0;
    let lines: Line[] = [],
      shapes: Shape[] = [],
      y = 0;
    // On ruled paper every space is a whole number of rules.
    const space = (n: number) =>
      pitch ? Math.round((n * spaceScale) / pitch) * pitch : n * spaceScale;
    const sizeOf = (key: SectionKey) => px(post.styles[key].size * scales[key]);

    function addLine(key: SectionKey, row: Token[], size: number, baseline: number, x: number, width: number, align: Align, color?: string) {
      const parts = row.flatMap((t) => t.parts),
        wide = widthOf(row) - parts.at(-1)!.spacing,
        from = x + alignIn(align, width - wide);
      let at = from;
      const line: Line = {
        section: key,
        x: from,
        width: wide,
        size,
        baseline,
        color,
        parts: parts.map((part) => {
          const placed = { ...part, x: at };
          at += part.width;
          return placed;
        }),
      };
      lines.push(line);
      line.parts.forEach((part, i) => {
        if (!part.under || line.parts[i - 1]?.under) return;
        let end = i;
        while (line.parts[end + 1]?.under) end++;
        const last = line.parts[end];
        shapes.push({
          type: "underline",
          x: part.x,
          y: baseline + size * 0.13,
          width: last.x + last.width - part.x,
          size,
          color: post.decor.color,
          seed: 200 + lines.length * 8 + i,
        });
      });
      return line;
    }
    /** Sets paragraphs from y downwards and moves y past them. */
    function text(key: SectionKey, value: string, place: Place = {}) {
      const style = fitFace({ ...post.styles[key], ...place.style }),
        size = place.size ?? sizeOf(key),
        lineHeight = size * style.lineHeight,
        x = place.x ?? left,
        width = place.width ?? maxWidth,
        // The section's own font, so emphasis never moves a baseline.
        { ascent, descent } = verticalMetrics(c, fontSpec(style, size), size);
      for (const source of value.trim().split("\n")) {
        if (!source.trim()) {
          y += pitch || post.paragraphGap * spaceScale;
          continue;
        }
        for (const row of avoidOrphan(rowsOf(key, source, size, width, place.style), width)) {
          if (!pitch && post.kind !== "classic") {
            // Emphasis set larger than its text gets the headroom it needs.
            const tallest = Math.max(
              ...row.flatMap((t) => t.parts).map((p) => parseFloat(p.font.match(/[\d.]+px/)![0])),
            );
            y += Math.max(0, tallest - size) * 0.75;
          }
          let baseline = y + (lineHeight - ascent - descent) / 2 + ascent;
          if (pitch) {
            y += Math.max(1, Math.ceil((size * 0.9) / pitch)) * pitch;
            // Sits just above the rule, as handwriting does.
            baseline = y - pitch * 0.09;
          } else y += lineHeight;
          addLine(key, row, size, baseline, x, width, place.align ?? style.align, place.color);
        }
      }
    }
    const section = (key: SectionKey, value: string, place?: Place) => {
      if (!value.trim()) return;
      y += space(post.styles[key].before);
      text(key, value, place);
      y += space(post.styles[key].after);
    };
    const art = (size: number, align: Align) => left + alignIn(align, maxWidth - size);

    function category() {
      if (!post.category.trim()) return;
      if (!post.decor.pill) return section("category", post.category);
      const style = post.styles.category,
        size = sizeOf("category"),
        padX = size * 0.8,
        padY = size * 0.32,
        from = lines.length;
      y += space(style.before) + padY;
      text("category", post.category, {
        x: left + padX,
        width: maxWidth - padX * 2,
        color: post.background,
      });
      for (const line of lines.slice(from)) {
        const height = size * style.lineHeight + padY * 2;
        shapes.push({
          type: "pill",
          x: line.x - padX,
          y: line.baseline - size * 0.36 - height / 2,
          width: line.width + padX * 2,
          height,
          color: style.color,
        });
      }
      y += padY + space(style.after);
    }
    function items() {
      const list = shownItems(post);
      if (!list.length) return;
      const style = post.styles.items,
        size = sizeOf("items"),
        inset = indent(scales.items);
      y += space(style.before);
      list.forEach((item, i) => {
        if (i && !pitch) y += post.paragraphGap * spaceScale;
        const from = lines.length;
        text("items", item.text, {
          x: left + inset,
          width: maxWidth - inset,
          align: "left",
        });
        // Markup on its own draws no words, so it gets no mark either.
        if (lines.length === from) return;
        const { baseline } = lines[from],
          mark = { x: left, color: post.list.color, seed: 60 + i };
        if (post.list.kind === "number")
          shapes.push({
            ...mark,
            type: "glyph",
            y: baseline,
            text: `${i + 1}.`,
            font: fontSpec(style, size),
          });
        else
          shapes.push({
            ...mark,
            type: post.list.kind === "bullet" ? "bullet" : item.done ? "check" : "box",
            y: baseline - size * 0.62,
            size: size * 0.68,
          });
      });
      y += space(style.after);
    }
    function stats() {
      const list = shownStats(post),
        { layout, dividers } = post.stats;
      if (!list.length) return;
      const compare = layout === "compare" && list.length === 2,
        columns = compare || (layout === "columns" && list.length > 1) ? 2 : 1,
        gutter = (compare ? 130 : 72) * spaceScale,
        cell = (maxWidth - gutter * (columns - 1)) / columns,
        gap = post.paragraphGap * spaceScale,
        value = post.styles.value;
      // All values share one size, and a number never breaks across lines.
      let size = px(value.size * scales.value * (layout === "single" ? 1.6 : 1));
      if (post.smartFit) {
        const widest = Math.max(
          ...list.map((s) => {
            c.font = fontSpec(value, size);
            const t = valueOf(s);
            return c.measureText(t).width + value.letterSpacing * [...t].length;
          }),
        );
        if (widest > cell) size = Math.floor(((size * cell) / widest) * 10) / 10;
      }
      y += space(value.before);
      const start = y;
      for (let i = 0; i < list.length; i += columns) {
        if (i) {
          if (dividers)
            shapes.push({
              type: "rule",
              x: left,
              y: y + gap / 2 - 1,
              width: maxWidth,
              height: 2,
              color: post.decor.color,
            });
          y += gap;
        }
        const top = y;
        let bottom = y;
        list.slice(i, i + columns).forEach((s, n) => {
          y = top;
          const place = { x: left + n * (cell + gutter), width: cell };
          if (compare)
            text("detail", n ? post.after : post.before, {
              ...place,
              style: captionStyle,
            });
          const middle = y + (size * value.lineHeight) / 2;
          if (valueOf(s).trim())
            text("value", valueOf(s), {
              ...place,
              size,
              color: compare && !n ? post.styles.label.color : undefined,
            });
          if (compare && n)
            shapes.push({
              type: "icon",
              name: "arrow",
              x: left + cell + gutter / 2 - 32 * spaceScale,
              y: middle - 32 * spaceScale,
              size: 64 * spaceScale,
              color: post.decor.color,
            });
          for (const key of ["label", "detail"] as const)
            if (s[key].trim()) {
              y += post.styles[key].before * spaceScale;
              text(key, s[key], place);
            }
          bottom = Math.max(bottom, y);
        });
        y = bottom;
      }
      if (layout === "columns" && columns === 2 && dividers)
        shapes.push({
          type: "rule",
          x: left + cell + gutter / 2 - 1,
          y: start,
          width: 2,
          height: y - start,
          color: post.decor.color,
        });
      y += space(value.after);
    }
    /** The logo, as a multiple of the text size. */
    const logoLead = (round: boolean, scale: number) => (size: number, beside: boolean): Lead => {
      // Inside a circle the logo is cropped to a square.
      const ratio = round ? 1 : logoRatio,
        // A very wide logo leaves at least half the column to the text.
        width = Math.min(size * scale * ratio, beside ? maxWidth / 2 : maxWidth),
        height = width / ratio;
      return {
        width, height, gap: size * 0.5, align: "box",
        draw: (x, y) => shapes.push({ type: "logo", x, y, width, height, round, color: "" }),
      };
    };
    /** Platform icons in a row, made smaller if they would crowd out the text. */
    const iconLead = (icons: readonly Handle[]) => (text: number, beside: boolean): Lead => {
      const { size, between, gap, align, opacity } = post.iconStyle,
        wide = (text * size) / 100,
        step = between * spaceScale,
        full = icons.length * wide + (icons.length - 1) * step,
        fit = Math.min(1, (beside ? maxWidth / 2 : maxWidth) / full);
      return {
        width: full * fit, height: wide * fit, gap: gap * spaceScale, align,
        draw: (x, y) =>
          icons.forEach((network, i) =>
            shapes.push({
              type: "social", network, x: x + i * (wide + step) * fit, y, size: wide * fit,
              opacity: opacity / 100, color: iconInk(post, network),
            }),
          ),
      };
    };
    /** Artwork beside one or two texts. Draws nothing, and returns false, if all are empty. */
    function badge(texts: [SectionKey, string][], leading?: (size: number, beside: boolean) => Lead) {
      // Markup on its own, such as "*", has no words to draw either.
      const rows = texts.filter(([key, value]) => rowsOf(key, value.trim(), sizeOf(key), maxWidth).length);
      if (!rows.length && !leading) return false;
      const lead = leading?.(sizeOf(rows[0]?.[0] ?? "handle"), rows.length > 0),
        leadWidth = lead?.width ?? 0,
        height = lead?.height ?? 0,
        gap = lead && rows.length ? lead.gap : 0,
        room = Math.max(1, maxWidth - leadWidth - gap),
        align = post.styles[rows[0]?.[0] ?? "handle"].align;
      const set = rows.flatMap(([key, value]) => {
        let size = sizeOf(key),
          lines = rowsOf(key, value.trim(), size, room);
        // Smart-fit keeps a name whole if a little smaller is enough; else it wraps.
        if (post.smartFit && lines.length > 1)
          for (let n = 99; n >= MIN_NAME_SCALE * 100; n--) {
            const smaller = px((size * n) / 100),
              fitted = rowsOf(key, value.trim(), smaller, room);
            if (fitted.length > 1) continue;
            size = smaller;
            lines = fitted;
            break;
          }
        return lines.map((row) => ({ key, size, row }));
      });
      const textWidth = Math.max(0, ...set.map((s) => widthOf(s.row))),
        x = left + alignIn(align, maxWidth - leadWidth - gap - textWidth);
      let textHeight = 0;
      const baselines = set.map((s) => {
        const { ascent, descent } = verticalMetrics(c, fontSpec(post.styles[s.key], s.size), s.size),
          baseline = textHeight + (s.size * 1.3 - ascent - descent) / 2 + ascent;
        textHeight += s.size * 1.3;
        return baseline;
      });
      // Icons line up with the capitals, not with the taller line of text.
      const caps = set.length ? baselines[0] - set[0].size * CAPS : 0,
        foot = baselines.at(-1) ?? height,
        from = {
          box: (textHeight - height) / 2,
          top: caps,
          middle: (caps + foot - height) / 2,
          bottom: foot - height,
        }[lead?.align ?? "box"],
        above = Math.max(0, -from),
        tallest = above + Math.max(textHeight, from + height),
        // On ruled paper the last row sits on a rule, as plain text does, unless
        // a large icon would reach far below it.
        ruled = pitch && lead && lead.align !== "box" && set.length > 0 && from + height - foot < pitch * 0.3,
        total = pitch ? Math.ceil((ruled ? above + foot + pitch * 0.09 : tallest) / pitch) * pitch : tallest,
        top = ruled ? y + total - pitch * 0.09 - foot : y + (total - tallest) / 2 + above;
      lead?.draw(x, top + from);
      set.forEach((s, i) =>
        addLine(s.key, s.row, s.size, top + baselines[i], x + leadWidth + gap, textWidth, "left"),
      );
      y += total;
      return true;
    }
    let signed: { lines: Line[]; shapes: Shape[] } | undefined;
    function sayWho(before: boolean) {
      const named = !!sign.text.trim(),
        lead =
          sign.logo && logo
            ? logoLead(false, named ? 1.6 : 2.4)
            : sign.icons.length
              ? iconLead(sign.icons)
              : undefined;
      if (!named && !lead) return;
      const { handle } = post.styles,
        from = { line: lines.length, shape: shapes.length };
      if (before) y += space(handle.before);
      if (lead) badge(named ? [["handle", sign.text]] : [], lead);
      else text("handle", sign.text);
      signed = { lines: lines.slice(from.line), shapes: shapes.slice(from.shape) };
      if (before) y += space(handle.after);
    }
    function slot(name: Slot) {
      const { decor, styles } = post;
      switch (name) {
        case "category":
          return category();
        case "items":
          return items();
        case "stats":
          return stats();
        case "author":
          return section("author", post.author.trim() && "— " + post.author);
        case "note":
          return section("note", post.source);
        case "date":
          if (!post.date.trim()) return;
          text("note", post.date, { align: "right" });
          y += space(styles.note.after);
          return;
        case "handle":
          if (!post.footer) sayWho(true);
          return;
        case "byline":
          if (!decor.author) return;
          if (
            badge(
              [
                ["author", kit.name],
                ["handle", usernameFor(post, kit)],
              ],
              logo && logoLead(true, 2.5),
            )
          )
            y += space(64);
          return;
        case "icon": {
          if (decor.icon === "none") return;
          const size = 92 * spaceScale;
          shapes.push({ type: "icon", name: decor.icon, x: art(size, styles.title.align), y, size, color: decor.color });
          y += size + space(30);
          return;
        }
        case "quote": {
          if (!decor.quote) return;
          const font = fontSpec({ ...styles.title, italic: false }, px(260 * spaceScale));
          c.font = font;
          const m = c.measureText("\u201C"),
            size = 260 * spaceScale,
            ascent = m.actualBoundingBoxAscent ?? size * 0.7,
            descent = m.actualBoundingBoxDescent ?? size * -0.45,
            // Optical alignment: the ink, not its side bearing, meets the margin.
            bearing = m.actualBoundingBoxLeft ?? 0,
            wide = (m.actualBoundingBoxRight ?? m.width) + bearing;
          shapes.push({
            type: "glyph",
            text: "\u201C",
            font,
            x: art(wide, styles.body.align) + bearing,
            y: y + ascent,
            color: decor.color,
          });
          y += ascent + descent + space(36);
          return;
        }
        case "separator":
          if (!decor.separator || !y || !post.closing.trim()) return;
          y += space(52);
          shapes.push({
            type: "rule",
            x: art(120, styles.closing.align),
            y,
            width: 120,
            height: 3,
            color: decor.color,
          });
          y += 3 + space(8);
          return;
        default:
          return section(name, post[name]);
      }
    }

    // The foot of the picture is set first, to know what is left above it.
    let foot = 0;
    const footed: { lines: Line[]; shapes: Shape[] } = { lines, shapes };
    if (post.footer) {
      sayWho(false);
      foot = y;
    }
    if (flow.includes("date") && post.pageNumber.trim()) {
      const signature = [...lines, ...shapes.map(shapeBox)],
        from = { line: lines.length, shape: shapes.length };
      y = 0;
      text("note", post.pageNumber, { align: "right" });
      const start = Math.min(...lines.slice(from.line).map((l) => l.x));
      // Beside the signature if there is room for both, else on a row below it.
      if (signature.some((s) => s.x + s.width + FOOT_GAP > start)) {
        lines.length = from.line;
        shapes.length = from.shape;
        y = foot;
        text("note", post.pageNumber, { align: "right" });
      }
      foot = Math.max(foot, y);
    }
    lines = [];
    shapes = [];
    y = 0;
    for (const name of flow) slot(name);

    const bottom = padBottom + (foot && foot + 40 * spaceScale);
    /** Where content starts if it must stay below a height. */
    const settle = (head: number) => {
      const slack = Math.max(0, (H - head - bottom - y) / 2),
        middle = (H + head - bottom - y) / 2;
      // The offset stops at the vertical padding, so it never causes overflow.
      const start = { top: middle - slack, center: middle, bottom: middle + slack }[post.anchor];
      return Math.min(middle + slack, Math.max(middle - slack, start + post.offsetY));
    };
    let head = padTop,
      top = settle(head),
      corner: Extract<Shape, { type: "logo" }> | undefined;
    if (post.decor.logo !== "none" && logo) {
      const width = Math.min(96 * logoRatio, maxWidth);
      corner = {
        type: "logo",
        x: post.decor.logo === "left" ? left : left + maxWidth - width,
        y: padTop,
        width,
        height: width / logoRatio,
        round: false,
        color: "",
      };
      // Content that would run into the corner logo starts below it instead.
      const spot = { ...shapeBox(corner), y: padTop - top };
      if ([...lines.map(lineBox), ...shapes.map(shapeBox)].some((b) => meet(b, spot))) {
        head += corner.height + 32 * spaceScale;
        top = settle(head);
      }
    }
    const move = (part: { lines: Line[]; shapes: Shape[] }, by: number) => {
      for (const line of part.lines) line.baseline += by;
      for (const shape of part.shapes) shape.y += by;
    };
    move({ lines, shapes }, top);
    let footTop = H - padBottom - foot;
    // The signature sits on a rule as well.
    if (pitch) footTop = top + Math.floor((footTop - top) / pitch) * pitch;
    move(footed, footTop);
    lines = [...lines, ...footed.lines];
    shapes = [...shapes, ...footed.shapes, ...(corner ? [corner] : [])];

    const clipped = { x: false, y: false },
      crowded = {
        x: lines.some((l) => l.width > maxWidth + 0.5),
        y: y > H - head - bottom + 0.5,
      };
    for (const line of lines) {
      const ink = inkBox(c, line);
      // Under a pixel is only the soft edge of a letter.
      if (ink.left < -1 || ink.right > WIDTH + 1) clipped.x = true;
      if (ink.top < -1 || ink.bottom > H + 1) clipped.y = true;
    }
    const textCut = clipped.x || clipped.y;
    // Icons and logos have to be whole too. Decorative artwork may run off the edge.
    for (const shape of shapes) {
      if (shape.type !== "social" && shape.type !== "logo") continue;
      const b = shapeBox(shape);
      if (b.x < -0.5 || b.x + b.width > WIDTH + 0.5) clipped.x = true;
      if (b.y < -0.5 || b.y + b.height > H + 0.5) clipped.y = true;
    }
    const cut = clipped.x || clipped.y;
    const sizes = same(0);
    for (const key of sectionKeys)
      sizes[key] = px(post.styles[key].size * scales[key]);
    return {
      lines,
      shapes,
      grid: pitch ? { at: top, spacing: pitch } : undefined,
      height: y,
      signature: signed && around([...signed.lines.map(lineBox), ...signed.shapes.map(shapeBox)]),
      sizes,
      fitted: lines.some((l) => scales[l.section] < 1),
      overflow: cut ? "canvas" : crowded.x || crowded.y ? "padding" : "none",
      artworkCut: cut && !textCut ? true : undefined,
      sides: cut ? clipped : crowded,
    };
  }

  // Text in a plain column, which smart-fit may shrink a little to wrap well.
  const flowing = drawnText(post, kit).filter(
    ({ key, text }) => !["value", "label", "detail"].includes(key) && text !== "\u201C",
  );
  /** Counts lone last words and lines that only just spill onto a second row. */
  function untidy(keys: SectionKey[], scale: number) {
    let count = 0;
    for (const { key, text } of flowing) {
      if (!keys.includes(key)) continue;
      const width = maxWidth - (key === "items" ? indent(scale) : 0);
      for (const source of text.trim().split("\n")) {
        const rows = rowsOf(key, source, px(post.styles[key].size * scale), width);
        if (isOrphan(rows, width)) count++;
        if (rows.length === 2) count++;
      }
    }
    return count;
  }
  function tidyScales() {
    const scales = same(1);
    const groups: SectionKey[][] = post.linkSizes
      ? [linkedKeys, ...sectionKeys.filter((k) => !linkedKeys.includes(k)).map((k) => [k])]
      : sectionKeys.map((k) => [k]);
    for (const keys of groups) {
      let best = untidy(keys, 1);
      for (let n = 99; best && n >= MIN_WRAP_SCALE * 100; n--) {
        const count = untidy(keys, n / 100);
        if (count < best) {
          best = count;
          for (const key of keys) scales[key] = n / 100;
        }
      }
    }
    return scales;
  }

  if (!post.smartFit) return compose(same(1), 1);
  const tidy = compose(tidyScales(), 1);
  if (tidy.overflow === "none") return tidy;
  // Too tall: shrink everything together, but never below a readable size.
  const main = (["body", "items", "label"] as const).filter((key) =>
      tidy.lines.some((l) => l.section === key),
    ),
    reading = Math.min(...(main.length ? main : (["body"] as const)).map((k) => post.styles[k].size));
  let low = Math.min(100, Math.ceil((MIN_BODY_SIZE / reading) * 100)),
    high = 100;
  let best = compose(same(low / 100), low / 100);
  while (low < high) {
    const mid = Math.ceil((low + high) / 2),
      attempt = compose(same(mid / 100), mid / 100);
    if (attempt.overflow === "none") {
      best = attempt;
      low = mid;
    } else high = mid - 1;
  }
  return best;
}
