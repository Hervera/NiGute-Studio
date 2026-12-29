import assert from "node:assert/strict";
import { headlineInk, inlineInk } from "./contrast.ts";
import { contrastNotice, draw } from "./render.ts";
import { ensureFonts, fontsReady, requiredFonts } from "./fonts.ts";
import { historyReducer } from "./history.ts";
import { layoutPost } from "./layout.ts";
import { measure, tokenize } from "./measure.ts";
import {
  editSection,
  initial,
  migrateV1,
  normalizePost,
  resetSection,
  setLinkFonts,
  setLinkSizes,
  setMarker,
  themeDesign,
  themes,
} from "./post.ts";
import JSZip from "jszip/dist/jszip.min.js";
import { readFileSync } from "node:fs";
const html = readFileSync("NiGute.html", "utf8");
new Function(
  html.slice(html.indexOf("<script>") + 8, html.lastIndexOf("</script>")),
);
const text = [];
const ctx = {
  measureText(t) {
    return {
      width: [...t].length * parseFloat(this.font.match(/[\d.]+px/)[0]) * 0.52,
    };
  },
  fillRect() {},
  fillText(t, x, y) {
    assert(x >= 0 && y <= canvas.height);
    text.push(t);
  },
  drawImage() {},
  createImageData(w, h) {
    return { data: new Uint8ClampedArray(w * h * 4) };
  },
  putImageData() {},
};
const canvas = { getContext: () => ctx };
globalThis.document = { createElement: () => ({ ...canvas }) };
for (const height of [1080, 1350, 1920])
  for (const theme of themes) {
    text.length = 0;
    const post = { ...initial, ...themeDesign(theme), height };
    assert.equal(draw(canvas, post).overflow, "none");
    assert.equal(canvas.width, 1080);
    assert.equal(canvas.height, height);
    assert.equal(
      text.join("").replaceAll(" ", ""),
      [initial.title, initial.intro, initial.body, initial.closing, initial.handle]
        .join("")
        .replace(/[\s*]/g, ""),
    );
  }
assert.equal(
  layoutPost(ctx, { ...initial, body: "long text ".repeat(300) }).overflow,
  "canvas",
);

// The mock font is wider than Lora, so most checks start from plain spacing.
const plainPost = editSection({ ...initial, intro: "", offsetY: 0 }, "body", {
  size: 58,
  letterSpacing: 0,
});
const lay = (patch) => layoutPost(ctx, { ...plainPost, ...patch });
const rows = (l, section = "body") =>
  l.lines
    .filter((x) => x.section === section)
    .map((x) => x.parts.map((p) => p.text).join(""));

// Measurement: letter spacing, touching punctuation and highlights.
assert.equal(measure(ctx, "abcd", '10px "Lora"', 0), 20.8);
assert.equal(measure(ctx, "abcd", '10px "Lora"', 2), 28.8);
const tokens = tokenize(ctx, "a *stop*, ==b c==", plainPost.styles.body, 50, 900);
assert.deepEqual(
  tokens.map((t) => t.parts.map((p) => p.text).join("")),
  ["a", " ", "stop,", " ", "b", " ", "c"],
);
assert(tokens[2].parts[0].em && !tokens[2].parts[1].em && tokens[4].parts[0].mark);
assert.match(tokens[2].parts[0].font, /^italic 700 50px "Lora"/);

// Wrapping: nothing leaves the padding, breaks survive, no lone last word.
const off = { smartFit: false };
for (const text of ["word ".repeat(40), "x".repeat(200), "one\ntwo\n\nthree"]) {
  const l = lay({ ...off, body: text });
  for (const x of l.lines) assert(x.x + x.width <= 1080 - 88 + 0.01);
}
assert.deepEqual(rows(lay({ body: "one\ntwo\n\nthree" })), ["one", "two", "three"]);
const long = "What should I really finally start doing?";
assert.deepEqual(rows(lay({ ...off, body: long })), [
  "What should I really finally",
  "start doing?",
]);
const gapped = lay({ paragraphGap: 100 }).height - lay({ paragraphGap: 0 }).height;
assert(Math.abs(gapped - 200) < 0.01);

// Smart-fit only shrinks when it is on, and only the section that needs it.
const spill = "What should I finally start now?";
const snug = lay({ body: spill });
assert.equal(rows(snug).length, 1);
assert(snug.fitted && snug.sizes.body < 58 && snug.sizes.body >= 58 * 0.88);
assert.equal(snug.sizes.title, 88);
const exact = lay({ ...off, body: spill });
assert.equal(exact.sizes.body, 58);
assert(!exact.fitted && rows(exact).length === 2);
const linked = layoutPost(ctx, setLinkSizes({ ...plainPost, title: "", body: spill }, true));
assert.equal(linked.sizes.closing, linked.sizes.body);

// Overflow: reported at the chosen size, or fitted when smart-fit is on.
const tall = "A line of text\n".repeat(16);
assert.equal(lay({ ...off, body: tall }).overflow, "canvas");
assert.equal(lay({ ...off, body: tall }).sizes.body, 58);
assert.equal(lay({ body: tall }).overflow, "none");
assert.equal(lay({ ...off, padY: 400 }).overflow, "padding");
const centred = lay({});
assert(Math.abs(centred.lines[0].baseline - (1350 - centred.height) / 2) < 100);

// Independent controls, links and resets.
const free = setLinkFonts(initial, false);
const solo = editSection(free, "body", { font: "Inter", size: 40, weight: 600 });
assert.deepEqual(solo.styles.title, initial.styles.title);
assert.deepEqual(solo.styles.closing, initial.styles.closing);
const family = editSection(initial, "closing", { font: "Inter" });
assert.equal(family.styles.title.font, "Inter");
assert.equal(family.styles.body.size, 60);
assert.equal(family.styles.intro.font, "Inter");
assert.equal(family.styles.handle.font, "DM Sans");
const sized = editSection(setLinkSizes(initial, true), "title", { size: 70 });
assert.equal(sized.styles.closing.size, 70);
assert.equal(sized.styles.handle.size, 38);
assert.deepEqual(resetSection(solo, "body", initial).styles, initial.styles);
const plain = setMarker({ ...initial, ...themeDesign(themes[1]) }, false);
assert.equal(plain.styles.title.color, "#FFFCF0");

// Old drafts, damaged drafts and undo.
const old = migrateV1({
  title: "T", body: "B", closing: "", handle: "@x", theme: 3, height: 1920,
  size: 30, font: "Arial", center: true, grain: false, marker: false,
});
assert.equal(old.title + old.body + old.closing + old.handle, "TB@x");
assert.equal(old.template + old.height, "midnight1920");
assert.equal(old.styles.body.size, 30);
assert.equal(old.styles.closing.font, "Arial");
assert.equal(old.styles.handle.align, "center");
assert(!old.marker.on && !old.texture.on);
const repaired = normalizePost({ styles: { title: { size: "x" } }, padX: null });
assert.deepEqual(repaired.styles.title, initial.styles.title);
assert.equal(repaired.padX, 88);
const start = { past: [], now: 0, future: [], tag: "", at: 0 };
const step = (h, now, at) =>
  historyReducer(h, { type: "edit", change: () => now, tag: "size", at });
const dragged = step(step(step(start, 1, 1000), 2, 1100), 3, 5000);
assert.deepEqual(dragged.past, [0, 2]);
const undone = historyReducer(dragged, { type: "undo" });
assert.equal(undone.now, 2);
assert.equal(historyReducer(undone, { type: "redo" }).now, 3);

// Words too long for a line: judged as drawn, joined parts included.
const inside = (l, padX = 88) => {
  for (const x of l.lines) assert(x.x + x.width <= 1080 - padX + 0.5, "too wide");
};
const bare = (t) => t.replace(/[\s*]|==/g, "");
for (const body of [
  "https://example.com/" + "a-very-long-path/".repeat(8),
  "#" + "OneVeryLongHashtag".repeat(5),
  "*" + "Emphasised".repeat(8) + "*",
  // Each part fits alone; only the joined word is too wide.
  "abcdefghijklmno*pqrstuvwxyzabc*==defghijklmno==",
  "See *https://example.com/" + "x".repeat(40) + "*, ==#" + "y".repeat(40) + "== now",
]) {
  for (const smartFit of [true, false]) {
    const l = lay({ body, smartFit });
    inside(l);
    assert.notEqual(l.overflow, "canvas");
    assert.equal(bare(rows(l).join("")), bare(body));
  }
}
// Bold is wider than regular in real fonts: a word may only spill once bold.
const boldWide = {
  font: "",
  measureText(t) {
    const m = ctx.measureText.call(this, t);
    return { width: m.width * (/italic 700/.test(this.font) ? 1.3 : 1) };
  },
};
inside(layoutPost(boldWide, { ...plainPost, ...off, body: "*" + "e".repeat(28) + "*" }));
assert.deepEqual(
  tokenize(ctx, "\u{1F469}\u200D\u{1F4BB}".repeat(40), plainPost.styles.body, 50, 900)[0]
    .parts[0].text,
  "\u{1F469}\u200D\u{1F4BB}",
);
// Clipping sideways is caught as well as clipping at the top and bottom.
const swash = {
  font: "",
  measureText(t) {
    return { ...ctx.measureText.call(this, t), actualBoundingBoxLeft: 9 };
  },
};
const cutLeft = layoutPost(swash, { ...plainPost, padX: 0 });
assert.equal(cutLeft.overflow, "canvas");
assert.deepEqual(cutLeft.sides, { x: true, y: false });
assert.equal(layoutPost(swash, plainPost).overflow, "none");
assert.deepEqual(lay({ ...off, body: tall }).sides, { x: false, y: true });

// Vertical offset moves the content but stops at the padding.
const at = (offsetY) => lay({ offsetY }).lines[0].baseline;
assert(Math.abs(at(20) - at(0) - 20) < 0.01);
const lowest = lay({ offsetY: 300, height: 1080 });
assert.equal(lowest.overflow, "none");
assert(lowest.lines.at(-1).baseline < 1080 - 80);

// Introduction: independent, optional, never guessed from an existing body.
assert.deepEqual(rows(layoutPost(ctx, initial), "intro"), [initial.intro]);
const introOnly = editSection(free, "intro", { size: 40, weight: 700 });
assert.deepEqual(introOnly.styles.body, initial.styles.body);
const { intro, offsetY, ...saved } = {
  ...plainPost,
  body: "First paragraph\n\nSecond",
};
const { intro: introStyle, ...savedStyles } = editSection(plainPost, "body", {
  font: "Inter",
  align: "center",
}).styles;
const reopened = normalizePost({ ...saved, styles: savedStyles });
assert.equal(reopened.intro + reopened.body, "First paragraph\n\nSecond");
assert.equal(reopened.offsetY, 0);
assert.deepEqual(reopened.styles.body, savedStyles.body);
assert.equal(reopened.styles.intro.font + reopened.styles.intro.align, "Intercenter");
assert.equal(migrateV1({ body: "One\n\nTwo" }).intro, "");

// Highlight contrast follows the background and the marker opacity.
const lagoon = { ...initial, ...themeDesign(themes[1]) };
const faint = (p, opacity) => ({ ...p, marker: { ...p.marker, opacity } });
assert.equal(inlineInk(initial, initial.styles.body).color, "#24211E");
assert.equal(inlineInk(lagoon, lagoon.styles.body).color, "#171717");
assert.equal(inlineInk(faint(lagoon, 10), lagoon.styles.body).color, "#FFFCF0");
assert.equal(
  inlineInk(initial, { ...initial.styles.body, color: "#7A0000" }).color,
  "#7A0000",
);
for (const theme of themes) {
  const p = { ...initial, ...themeDesign(theme), body: "a ==b== *c*" };
  assert.equal(contrastNotice(p, layoutPost(ctx, p)), "", theme.name);
}
const dim = faint(lagoon, 10);
assert.match(contrastNotice(dim, layoutPost(ctx, dim)), /hard to read/);
assert.equal(headlineInk(dim, false).color, "#171717");
assert.equal(headlineInk(lagoon, true).color, "#171717");

// Font loading: right faces requested, and a failure never passes silently.
const specs = requiredFonts(initial).map(([spec]) => spec);
for (const want of ['700 40px "Lora"', '400 40px "Lora"', '500 40px "Lora"', 'italic 700 40px "Lora"', '500 40px "DM Sans"'])
  assert(specs.some((s) => s.startsWith(want)), want);
const loaded = new Set();
document.fonts = {
  ready: Promise.resolve(),
  check: (s) => loaded.has(s),
  load: async (s) => loaded.add(s),
};
await ensureFonts(initial);
assert(fontsReady(initial));
loaded.clear();
document.fonts.load = async () => [];
await assert.rejects(ensureFonts(initial));

const z = new JSZip();
z.file("test", "ok");
assert((await z.generateAsync({ type: "uint8array" })).length > 100);
console.log(
  "Passed layout, measurement, wrapping, smart-fit, overflow, controls, migration, undo, font loading, JS parse and ZIP tests",
);
