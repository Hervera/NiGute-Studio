// Templates, lists, statistics, platforms and signatures on a mock canvas.
import assert from "node:assert/strict";
import { batchPost, batchSample } from "../src/model/batch.ts";
import { facesOf } from "../src/canvas/font-list.ts";
import { requiredFonts } from "../src/canvas/fonts.ts";
import { historyReducer } from "../src/lib/history.ts";
import { defaultKit, normalizeKit, setZone, signature } from "../src/model/kit.ts";
import { layoutPost } from "../src/canvas/layout.ts";
import { tokenize } from "../src/canvas/measure.ts";
import { normalizeDesign, normalizePost } from "../src/model/normalize.ts";
import { platforms, safeInsets, zoneBoxes } from "../src/model/platforms.ts";
import { contentOf, designOf, initial, sectionKeys, WIDTH } from "../src/model/post.ts";
import { applyDesign, applyScheme, hiddenFields, kindOf, templateFor, templates } from "../src/model/templates.ts";

const ctx = {
  measureText(t) {
    const size = parseFloat(this.font.match(/[\d.]+px/)[0]);
    return { width: [...t].length * size * 0.5 };
  },
};
const post = (id, patch = {}) => {
  const t = templateFor(id);
  return { ...initial, ...t.example, ...t.design, template: id, ...patch };
};
const lay = (p, kit) => layoutPost(ctx, p, kit);
const rows = (l, section) =>
  l.lines.filter((x) => x.section === section).map((x) => x.parts.map((q) => q.text).join(""));
const shapes = (l, type) => l.shapes.filter((s) => s.type === type);
const json = (v) => JSON.parse(JSON.stringify(v));

// The registry: unique, complete, and every example fits every format.
assert.equal(new Set(templates.map((t) => t.id)).size, 10);
for (const t of templates) {
  assert(t.name && t.description && t.categories.length && t.formats.length, t.id);
  assert.deepEqual(normalizeDesign(json(t.design), t.design), t.design, t.id);
  for (const key of sectionKeys) {
    const s = t.design.styles[key],
      faces = facesOf(s.font);
    assert(faces.weights.includes(s.weight) && (!s.italic || faces.italic), `${t.id} ${key}`);
    assert.match(s.color, /^#[\dA-F]{6}$/i, `${t.id} ${key}`);
  }
  for (const id of t.formats) {
    const { width, height } = platforms.find((p) => p.id === id);
    for (const fitSafe of [false, true]) {
      const p = post(t.id, { platform: id, width, height, fitSafe }),
        l = lay(p);
      assert.equal(l.overflow, "none", `${t.id} ${id}`);
      const { top, right, bottom } = fitSafe ? safeInsets(id, {}) : { top: 0, right: 0, bottom: 0 };
      for (const x of l.lines) {
        assert(x.x >= 0 && x.x + x.width <= WIDTH - right, `${t.id} ${id} right`);
        assert(x.baseline - x.size * 0.7 >= top && x.baseline <= height - bottom, `${t.id} ${id} height`);
      }
    }
  }
}

// Switching keeps every word, including what the next design does not show.
const full = {
  ...initial,
  category: "HOW TO",
  source: "My notes",
  author: "A. Friend",
  date: "1 May",
  pageNumber: "3",
  items: [{ text: "One", done: false }],
  statistics: [{ prefix: "", value: "7", suffix: "", label: "days", detail: "" }],
};
let tour = full;
for (const t of [...templates, templates[0]]) {
  tour = applyDesign(tour, t.design, t.id);
  assert.deepEqual(contentOf(tour), contentOf(full), t.id);
  for (const s of kindOf(tour).schemes)
    assert.deepEqual(contentOf(applyScheme(tour, s)), contentOf(full));
}
assert.deepEqual(designOf(tour), templates[0].design);
assert.deepEqual(hiddenFields(tour), ["category", "author", "source", "date", "pageNumber", "items", "statistics"]);
assert.deepEqual(hiddenFields(applyDesign(full, templateFor("numbers").design, "numbers")), ["intro", "author", "date", "pageNumber", "items"]);

// Undo and redo cross a template change.
const start = { past: [], now: full, future: [], tag: "", at: 0 };
const switched = historyReducer(start, {
  type: "edit", tag: "", at: 1,
  change: (p) => applyDesign(p, templateFor("notebook").design, "notebook"),
});
assert.equal(switched.now.kind, "notebook");
const undone = historyReducer(switched, { type: "undo" });
assert.equal(undone.now, full);
assert.equal(historyReducer(undone, { type: "redo" }).now, switched.now);

// Stored posts and custom designs come back exactly; damaged ones are repaired.
for (const t of templates) {
  const p = { ...post(t.id), platform: "tiktok", height: 1920, fitSafe: true, signMode: "website" };
  assert.deepEqual(normalizePost(json(p)), p, t.id);
}
const broken = normalizePost({
  kind: "notebook", template: "custom-x", page: { spacing: 9999, color: "red" },
  list: { kind: "stars" }, items: ["Text", 5, { text: 3 }], statistics: "none", platform: "myspace",
  decor: { icon: "constructor" },
});
assert.equal(broken.page.spacing, 160);
assert.equal(broken.page.color, templateFor("notebook").design.page.color);
assert.equal(broken.list.kind, "check");
assert.equal(broken.decor.icon, "none");
assert.deepEqual(broken.items.map((i) => i.text), ["Text", "", ""]);
assert.equal(broken.platform + broken.width, "instagram-portrait1080");
assert.equal(normalizePost({ kind: "toString" }).kind, "classic");
// Drafts from before platforms keep their format and their own signature.
const old = normalizePost({ title: "T", body: "B", handle: "@mine", height: 1920 });
assert.equal(old.platform + old.height + old.kind, "instagram-story1920classic");
assert.equal(signature(old, defaultKit).text, "@mine");
const custom = normalizePost({ platform: "custom", width: 99999, height: 630 });
assert.equal(custom.width + "x" + custom.height, "2400x630");

// Notebook: text sits on the rules, whatever the size, wrapping or fitting.
for (const patch of [
  {},
  { body: "A note that is long enough to wrap over several lines of the page, twice." },
  { date: "1 May", pageNumber: "4", closing: "The end." },
  { items: Array(12).fill({ text: "A fairly long item that needs two lines", done: true }) },
]) {
  const l = lay(post("notebook", patch)),
    { at, spacing } = l.grid;
  assert.equal(l.overflow, "none");
  for (const x of l.lines) {
    const above = (((at - x.baseline) % spacing) + spacing) % spacing;
    assert(Math.abs(above - spacing * 0.09) < 0.01, `${above} above a rule of ${spacing}`);
  }
}
const list = (kind, patch) => {
  const p = post("notebook", patch);
  return lay({ ...p, list: { ...p.list, kind } });
};
const mixed = { items: [{ text: "a", done: true }, { text: "b", done: false }, { text: " ", done: true }] };
assert.equal(shapes(list("check", mixed), "check").length, 1);
assert.equal(shapes(list("check", mixed), "box").length, 1);
assert.equal(shapes(list("bullet", mixed), "bullet").length, 2);
assert.deepEqual(shapes(list("number", mixed), "glyph").map((s) => s.text), ["1.", "2."]);
assert.deepEqual(list("check", mixed).shapes, list("check", mixed).shapes);
// Marks line up at the margin, and wrapped lines line up with the text.
const wrapped = list("check", { items: [{ text: "word ".repeat(14), done: true }] }),
  xs = new Set(wrapped.lines.filter((l) => l.section === "items").map((l) => l.x));
assert.equal(xs.size, 1);
assert(shapes(wrapped, "check")[0].x < [...xs][0]);
const unruled = post("notebook");
assert.equal(lay({ ...unruled, page: { ...unruled.page, rules: false } }).grid, undefined);

// Statistics: every arrangement, and numbers that never break or spill.
const four = ["5", "35", "1,825", "1,000,000,000"].map((value, i) => ({
  prefix: "$", value, suffix: "", label: "Label " + i, detail: i ? "" : "More",
}));
const stats = (layout, statistics = four, patch = {}) => {
  const p = post("numbers", { statistics, ...patch });
  return lay({ ...p, stats: { ...p.stats, layout } });
};
for (const [layout, count] of [["stack", 4], ["columns", 4], ["single", 1], ["compare", 2]]) {
  const l = stats(layout);
  assert.deepEqual(rows(l, "value"), four.slice(0, count).map((s) => "$" + s.value), layout);
  assert.equal(l.overflow, "none", layout);
}
const columns = stats("columns").lines.filter((l) => l.section === "value");
assert.equal(columns[0].baseline, columns[1].baseline);
assert(columns[2].baseline > columns[0].baseline && columns[1].x > columns[0].x + columns[0].width);
assert.equal(new Set(columns.map((l) => l.size)).size, 1);
assert.deepEqual(rows(stats("compare"), "detail").slice(0, 1), ["BEFORE"]);
assert.equal(shapes(stats("compare"), "icon")[0].name, "arrow");
assert.equal(shapes(stats("compare", four.slice(0, 1)), "icon").length, 0);
assert.equal(rows(stats("stack", []), "value").length, 0);
assert(stats("single", four.slice(0, 1)).lines[0].size > stats("stack", four.slice(0, 1)).lines[0].size);

// Signatures follow the platform until one is typed.
const sign = (patch, kit = defaultKit) => signature({ ...initial, ...patch }, kit);
for (const [platform, want] of [
  ["instagram-story", "@nigute.guides"], ["tiktok", "@nigute.guides"],
  ["linkedin-square", "@nigute-guides"], ["facebook-portrait", "nigute.com"], ["custom", "nigute.com"],
])
  assert.equal(sign({ platform }).text, want);
assert.equal(sign({ platform: "tiktok", signPlatform: "custom", handle: "@me" }).text, "@me");
assert.equal(sign({ signMode: "website" }).text, "nigute.com");
assert.deepEqual(sign({ signMode: "logo" }, { ...defaultKit, logo: "" }), { text: "", logo: false, icons: [] });
const withLogo = { ...defaultKit, logo: "data:image/png;base64,AA" };
assert.deepEqual(sign({ signMode: "logo-username" }, withLogo), { text: "@nigute.guides", logo: true, icons: [] });
assert.deepEqual(rows(lay(post("minimal", { signMode: "none" })), "handle"), []);
assert.deepEqual(normalizeKit(json(withLogo)), withLogo);
assert.deepEqual(normalizeKit({ handles: { tiktok: 5 }, logo: "javascript:x", zones: { tiktok: { caption: 9e9 } } }), defaultKit);

// Safe areas: stacked zones, adjustable, and only used when asked for.
assert.deepEqual(safeInsets("tiktok", {}), { top: 160, right: 140, bottom: 400 });
assert.deepEqual(safeInsets("instagram-portrait", {}), { top: 0, right: 0, bottom: 0 });
const zones = setZone(defaultKit, "tiktok", "caption", 300);
assert.equal(safeInsets("tiktok", zones.zones).bottom, 460);
for (const z of zoneBoxes("tiktok", zones.zones))
  assert(z.x >= 0 && z.y >= 0 && z.x + z.width <= 1080 && z.y + z.height <= 1920, z.id);
const tik = post("discovery", { platform: "tiktok", height: 1920 });
assert.deepEqual(lay(tik), lay(tik, zones));
assert.notDeepEqual(lay({ ...tik, fitSafe: true }), lay({ ...tik, fitSafe: true }, zones));

// Inline colours and underlines; near misses stay as typed.
const style = { ...initial.styles.body, size: 40 };
const parts = (text, s = style) => tokenize(ctx, text, s, s, 2000).flatMap((t) => t.parts);
const text = (list) => list.map((p) => p.text).join("");
assert.deepEqual(
  parts("a [lime:b *c*] d").filter((p) => p.text.trim()).map((p) => [p.text, p.color, p.em]),
  [["a", undefined, false], ["b", "#DFFF32", false], ["c", "#DFFF32", true], ["d", undefined, false]],
);
assert.deepEqual(parts("an __old friend__ now").filter((p) => p.under).map((p) => p.text), ["old", " ", "friend"]);
for (const plain of ["Name: ____ and ____", "snake__case__name", "[note: x]", "[lime:open", "a ] b", "__ a __"])
  assert.equal(text(parts(plain)), plain);
assert.equal(text(parts("Go [teal:now]", { ...style, uppercase: true })), "GO NOW");

// Fonts are asked for in the exact weight drawn, capitals included.
for (const t of templates) {
  const p = post(t.id, { signMode: "username" });
  p.decor = { ...p.decor, author: true, quote: true };
  p.stats = { ...p.stats, layout: "compare" };
  const need = new Set(requiredFonts(p).map(([spec]) => spec)),
    l = lay(p);
  const drawn = [...l.lines.flatMap((x) => x.parts), ...shapes(l, "glyph")].map((x) =>
    x.font.replace(/[\d.]+px/, "40px"),
  );
  for (const font of drawn) assert(need.has(font), `${t.id}: ${font}`);
}

// The comparison captions load their own weight, with nothing else to load it.
const alone = post("numbers", { closing: "", statistics: four.slice(0, 2) });
alone.stats = { ...alone.stats, layout: "compare" };
assert(requiredFonts(alone).some(([spec]) => spec.startsWith('700 40px "Inter"')));

// Batch: suits each layout, never borrows words, and refuses bad fields.
for (const t of templates) {
  const p = post(t.id);
  for (const entry of json(batchSample(p))) {
    const made = batchPost(p, entry);
    assert(made, t.id);
    assert.equal(lay(made).overflow, "none", t.id);
  }
  assert.deepEqual(designOf(batchPost(p, { body: "x", title: "y", items: ["z"], stats: [{ value: 5 }] })), t.design);
}
assert.equal(batchPost(post("paper"), { body: "Only" }).title, "");
assert.equal(batchPost(post("numbers"), { stats: [{ value: 5, label: "a" }] }).statistics[0].value, "5");
assert.equal(batchPost(post("notebook"), { items: ["a", { text: "b", done: false }] }).items[1].done, false);
assert.equal(batchPost({ ...post("paper"), platform: "linkedin-square" }, { body: "x", handle: "@z" }).signPlatform, "custom");
for (const bad of [null, 5, {}, { body: 5 }, { body: "" }, { title: "No body" }, { body: "x", items: "a" }, { body: "x".repeat(7000) }])
  assert.equal(batchPost(post("paper"), bad), null);
assert.equal(batchPost(post("numbers"), { intro: "Hidden here" }), null);

console.log("Passed template, switching, notebook, list, statistics, signature, safe-area, inline colour, font and batch tests");
