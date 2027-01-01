import assert from "node:assert/strict";
import { headlineInk, inlineInk } from "../src/canvas/contrast.ts";
import { contrastNotice, draw } from "../src/canvas/render.ts";
import { ensureFonts, fontsReady, requiredFonts } from "../src/canvas/fonts.ts";
import { historyReducer } from "../src/lib/history.ts";
import { layoutPost } from "../src/canvas/layout.ts";
import { measure, tokenize } from "../src/canvas/measure.ts";
import { bundled, facesOf } from "../src/canvas/font-list.ts";
import {
  designOf,
  editEmphasis,
  editSection,
  emphasisIn,
  initial,
  resetSection,
  setEmphasisInherit,
  setLinkFonts,
  setLinkSizes,
  setMarker,
  themeDesign,
  themes,
} from "../src/model/post.ts";
import { migrateV1, normalizeDesign, normalizePost } from "../src/model/normalize.ts";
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

// One family throughout, as every post was before Paper mixed its fonts.
const { background, emphasis, ...type } = themeDesign(themes[1]);
const classic = { ...initial, ...type };
// The mock font is wider than Lora, so most checks start from plain spacing.
const plainPost = editSection({ ...classic, intro: "", offsetY: 0 }, "body", {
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
const at50 = { ...plainPost.styles.body, size: 50 },
  strong50 = { ...at50, weight: 700, italic: true };
const tokens = tokenize(ctx, "a *stop*, ==b c==", at50, strong50, 900);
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
const family = editSection(classic, "closing", { font: "Inter" });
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
  tokenize(ctx, "\u{1F469}\u200D\u{1F4BB}".repeat(40), at50, strong50, 900)[0]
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
const { intro, offsetY, kind, ...saved } = {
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

// Fonts only offer, and only keep, weights and styles that are bundled.
const css = readFileSync("fonts/fonts.css", "utf8");
for (const [font, { weights, italic }] of Object.entries(bundled)) {
  const found = [...css.matchAll(/@font-face \{([^}]+)\}/g)]
    .map((m) => m[1])
    .filter((f) => f.includes(`font-family: '${font}'`));
  assert(found.length, font);
  assert.equal(found.some((f) => f.includes("style: italic")), italic, font);
  for (const style of italic ? ["normal", "italic"] : ["normal"])
    for (const w of weights)
      assert.equal(
        found.filter((f) => {
          const [from, to = from] = f.match(/weight: ([\d ]+)/)[1].split(" ");
          return f.includes(`style: ${style}`) && w >= from && w <= to;
        }).length,
        2,
        `${font} ${w} ${style}`,
      );
}
const black = editSection(initial, "title", { font: "Merriweather Display", weight: 900 });
assert.equal(normalizePost(JSON.parse(JSON.stringify(black))).styles.title.weight, 900);
assert.equal(normalizePost({ ...black, styles: { title: { font: "Lora", weight: 900 } } }).styles.title.weight, 700);
assert.equal(editSection(black, "title", { font: "DM Sans" }).styles.title.weight, 700);
assert(!editSection(initial, "closing", { font: "Merriweather Display" }).styles.closing.italic);
assert.deepEqual(facesOf("Georgia").weights, [400, 700]);
assert.equal(facesOf("constructor").weights.length, 4);

// The approved Paper type, and links that leave it alone.
const face = ({ font, size, weight, italic, letterSpacing }) =>
  [font, size, weight, italic, letterSpacing].join("|");
const approvedHeadline = "Merriweather|84|700|false|-0.3",
  approvedEmphasis = "Source Serif 4|60|700|true|-1.6",
  approvedClosing = "Source Serif 4|69|700|true|-2.9";
assert.equal(face(initial.styles.title), approvedHeadline);
assert.equal(face(initial.emphasisStyle), approvedEmphasis);
assert.equal(face(initial.styles.closing), approvedClosing);
assert.equal(initial.emphasis + initial.styles.closing.color, "#006D68#24211E");
assert(!initial.linkFonts);
assert.equal(face(editSection(initial, "body", { font: "Inter" }).styles.title), approvedHeadline);
assert.equal(face(setLinkFonts(initial, true).emphasisStyle), approvedEmphasis);
// Resetting a section of an old, linked draft must not restyle its siblings.
const partly = resetSection(classic, "title", initial);
assert.equal(face(partly.styles.title), approvedHeadline);
assert.deepEqual(partly.styles.body, classic.styles.body);

// Emphasis is independent of the body, or follows it.
const own = editEmphasis(initial, { font: "Playfair Display", size: 66, letterSpacing: 2 });
assert.deepEqual(own.styles, initial.styles);
assert.equal(face(emphasisIn(own, "body")), "Playfair Display|66|700|true|2");
assert.equal(emphasisIn(own, "title").size, 66 * (84 / 60));
assert.equal(editEmphasis(own, { font: "Merriweather Display" }).emphasisStyle.italic, false);
const follows = setEmphasisInherit(initial, true);
assert.equal(face(emphasisIn(follows, "body")), "Lora|60|700|true|-1");
assert.equal(
  face(emphasisIn(editSection(follows, "body", { font: "Inter", size: 40 }), "body")),
  "Inter|40|700|true|-1",
);
assert.equal(face(emphasisIn(setEmphasisInherit(follows, false), "body")), "Lora|60|700|true|-1");
// Designs saved before emphasis had its own type keep following their body.
const { emphasisStyle, kind: _, decor, ...before } = designOf(classic);
const kept = normalizeDesign(before, themeDesign(themes[0]));
assert(kept.emphasisStyle.inherit && kept.linkFonts);
assert.deepEqual(kept.styles, classic.styles);
assert.deepEqual(normalizeDesign(JSON.parse(JSON.stringify(designOf(own))), themeDesign(themes[0])), designOf(own));
assert.equal(migrateV1({ body: "x", font: "Arial" }).emphasisStyle.inherit, true);
assert.equal(face(migrateV1({ body: "x", font: "Arial" }).styles.title), "Arial|88|700|false|0");

// Mixed fonts are measured, wrapped and fitted with the emphasis font itself.
const wideEm = {
  font: "",
  measureText(t) {
    const m = ctx.measureText.call(this, t);
    return { width: m.width * (/Source Serif/.test(this.font) ? 2 : 1) };
  },
};
const mixed = { ...editEmphasis(plainPost, { ...initial.emphasisStyle, letterSpacing: 3 }), body: "ab *cd* ef" };
const [line] = layoutPost(wideEm, mixed).lines.filter((l) => l.section === "body");
const em = line.parts.find((p) => p.em);
assert.equal(em.width, 2 * 60 * 0.52 * 2 + 3 * 2);
assert.equal(line.parts[line.parts.indexOf(em) + 1].x, em.x + em.width);
const fits = "one two three *four* five";
assert.equal(rows(layoutPost(ctx, { ...mixed, ...off, body: fits })).length, 1);
assert.equal(rows(layoutPost(wideEm, { ...mixed, ...off, body: fits + " six" })).length, 2);
const shrunk = layoutPost(wideEm, { ...mixed, body: "one two three *fourth* five" });
assert(shrunk.fitted && rows(shrunk).length === 1);
assert.match(
  shrunk.lines.find((l) => l.section === "body").parts.find((p) => p.em).font,
  new RegExp(` ${Math.round(60 * (shrunk.sizes.body / 58) * 10) / 10}px`),
);
// Larger emphasis never moves a line, wherever it falls in it.
const bodyLines = (size, body) =>
  layoutPost(ctx, { ...editEmphasis(mixed, { size }), ...off, body })
    .lines.map((l) => l.baseline);
assert.deepEqual(bodyLines(90, "*a* b\n\nc *d*"), bodyLines(60, "a b\n\nc d"));

// Font loading: right faces requested, and a failure never passes silently.
const specs = requiredFonts(initial).map(([spec]) => spec);
for (const want of ['700 40px "Merriweather"', '400 40px "Lora"', '500 40px "Lora"', 'italic 700 40px "Source Serif 4"', '500 40px "DM Sans"'])
  assert(specs.some((s) => s.startsWith(want)), want);
const loaded = new Set();
const faces = ["Merriweather", "Merriweather Display", "Lora", "Source Serif 4", "DM Sans"].map((family) => ({ family: `"${family}"` }));
document.fonts = {
  [Symbol.iterator]: () => faces[Symbol.iterator](),
  ready: Promise.resolve(),
  check: (s) => loaded.has(s),
  load: async (s) => loaded.add(s),
};
await ensureFonts(initial);
assert(fontsReady(initial));
// Without the stylesheet browsers call an unknown font ready; the app must not.
const known = faces.splice(0);
assert(!fontsReady(initial));
await assert.rejects(ensureFonts(initial));
faces.push(...known);
loaded.clear();
document.fonts.load = async () => [];
await assert.rejects(ensureFonts(initial));

const z = new JSZip();
z.file("test", "ok");
assert((await z.generateAsync({ type: "uint8array" })).length > 100);
console.log(
  "Passed layout, measurement, wrapping, smart-fit, overflow, controls, font weights, emphasis, migration, undo, font loading, JS parse and ZIP tests",
);
