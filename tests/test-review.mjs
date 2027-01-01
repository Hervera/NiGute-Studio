// Regressions found in review: empty and long signatures, batch losses, footer
// collisions, coloured words and safe areas. Each runs on its own mock canvas.
import assert from "node:assert/strict";
import test from "node:test";
import * as batch from "../src/model/batch.ts";
import * as contrast from "../src/canvas/contrast.ts";
import { defaultKit, loadLogo, normalizeKit, setZone } from "../src/model/kit.ts";
import { layoutPost } from "../src/canvas/layout.ts";
import { normalizePost } from "../src/model/normalize.ts";
import * as platforms from "../src/model/platforms.ts";
import { initial, unitHeight, WIDTH } from "../src/model/post.ts";
import { contrastNotice } from "../src/canvas/render.ts";
import { templateFor, templates } from "../src/model/templates.ts";

const ctx = {
  measureText(t) {
    const size = parseFloat(this.font.match(/[\d.]+px/)[0]);
    return { width: [...t].length * size * 0.5 };
  },
};
// Logos of any shape, named by their proportions.
globalThis.Image = class {
  async decode() {
    [this.naturalWidth, this.naturalHeight] = this.src.match(/\d+x\d+/)[0].split("x").map(Number);
  }
};
const withLogo = async (size, kit = defaultKit) => {
  const branded = { ...kit, logo: `data:image/png;base64,${size}` };
  await loadLogo(branded);
  return branded;
};
const post = (id, patch = {}) => {
  const t = templateFor(id);
  return structuredClone({ ...initial, ...t.example, ...t.design, template: id, ...patch });
};
const header = (patch) => {
  const p = post("minimal", patch);
  p.decor.author = true;
  return p;
};
const lay = (p, kit) => layoutPost(ctx, p, kit);
const textOf = (l, section) =>
  l.lines.filter((x) => x.section === section).flatMap((x) => x.parts.map((q) => q.text)).join("").replace(/\s/g, "");
const shape = (l, type) => l.shapes.filter((s) => s.type === type);
const named = (name, instagram = "@nigute.guides") => ({
  ...defaultKit, logo: "", name, handles: { ...defaultKit.handles, instagram },
});

test("author header: empty, blank and markup-only names never crash", async () => {
  for (const name of ["", "   ", "*", "Name"])
    for (const handle of ["", "  ", "==", "@me"]) {
      const kit = named(name, handle),
        p = header({ signMode: "none" }),
        text = (s) => (/[\w]/.test(s) ? s : "");
      for (const k of [kit, normalizeKit(JSON.parse(JSON.stringify(kit))), await withLogo("10x10", kit)]) {
        const l = lay(p, k);
        assert.equal(textOf(l, "author"), text(name));
        assert.equal(textOf(l, "handle"), text(handle));
        assert.equal(shape(l, "logo").length, k.logo ? 1 : 0);
      }
    }
});
test("author header: an empty row leaves no gap behind", () => {
  const bare = post("minimal", { signMode: "none" }),
    p = header({ signMode: "none" });
  assert.deepEqual(lay(p, named("", "")), lay(bare, named("", "")));
  const both = lay(p, named("Name", "@me")).height,
    one = lay(p, named("Name", "")).height;
  assert(one < both && one > lay(bare).height);
});
test("lists and signatures of markup alone never crash", async () => {
  for (const kind of ["check", "bullet", "number"]) {
    const p = post("notebook", { items: [{ text: "*", done: true }, { text: "Real", done: true }] });
    p.list.kind = kind;
    assert.equal(textOf(lay(p), "items"), "Real");
  }
  const p = post("minimal", { signMode: "logo-username", signPlatform: "custom", handle: "*" });
  assert.equal(shape(lay(p, await withLogo("10x10")), "logo").length, 1);
});
test("long names and usernames are drawn whole, with and without a logo", async () => {
  const names = ["Her story of money, habits and quiet mornings, told slowly every week"],
    handles = ["@" + "averylongusername".repeat(4), "one two three four five six seven eight nine ten eleven twelve"];
  for (const name of names)
    for (const handle of handles)
      for (const size of ["", "10x10", "90x10", "512x4"])
        for (const smartFit of [true, false]) {
          const kit = size ? await withLogo(size, named(name, handle)) : named(name, handle);
          for (const p of [
            header({ smartFit, signMode: "logo-username" }),
            post("discovery", { smartFit, signMode: "logo-username" }),
            post("editorial", { smartFit, signMode: "logo-username" }),
          ]) {
            const l = lay(p, kit),
              times = p.decor.author ? 2 : 1;
            assert.equal(textOf(l, "handle"), handle.replace(/\s/g, "").repeat(times), `${p.kind} ${size}`);
            if (p.decor.author) assert.equal(textOf(l, "author"), name.replace(/\s/g, ""));
            for (const x of l.lines)
              assert(x.x >= p.padX - 1 && x.x + x.width <= WIDTH - p.padX + 1, `${p.kind} ${size} leaves the column`);
            for (const s of shape(l, "logo"))
              assert(s.x >= p.padX - 1 && s.x + s.width <= WIDTH - p.padX + 1, `${p.kind} logo ${size}`);
          }
        }
});
test("a signature too tall for the canvas is reported, not cut", () => {
  const p = header({ signMode: "none", signPlatform: "custom", handle: "word ".repeat(40), smartFit: false, body: "line\n".repeat(14) });
  assert.notEqual(lay(p).overflow, "none");
  assert.equal(textOf(lay(p), "handle"), "word".repeat(40));
});

const overlaps = (a, b) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.top < b.bottom && b.top < a.bottom;
test("notebook: the page number and signature never share a space", async () => {
  const long = "@a.rather.long.username.that.nearly.fills.the.page";
  for (const align of ["left", "center", "right"])
    for (const handle of ["@nigute.guides", long, long + long])
      for (const signMode of ["username", "logo", "logo-username"])
        for (const logo of ["", "10x10", "90x10", "512x4"])
          for (const pageNumber of ["4", "Page 12 of a long notebook"])
            for (const rules of [true, false]) {
              const p = post("notebook", { signPlatform: "custom", handle, signMode, pageNumber });
              p.styles.handle.align = align;
              p.page.rules = rules;
              const l = lay(p, logo ? await withLogo(logo) : defaultKit),
                box = (x) => ({ x: x.x, width: x.width, top: x.baseline - x.size * 0.7, bottom: x.baseline + x.size * 0.2 }),
                notes = l.lines.filter((x) => x.section === "note").map(box),
                signed = [
                  ...l.lines.filter((x) => x.section === "handle").map(box),
                  ...shape(l, "logo").map((s) => ({ ...s, top: s.y, bottom: s.y + s.height })),
                ],
                main = l.lines.filter((x) => x.section === "items").map(box),
                name = [align, signMode, logo, handle.length, pageNumber, rules].join();
              assert(notes.length, name);
              for (const n of notes) for (const s of [...signed, ...main]) assert(!overlaps(n, s), name);
              for (const s of signed) for (const m of main) assert(!overlaps(s, m), name);
              for (const n of [...notes, ...signed]) assert(n.bottom <= 1350, name);
            }
});
test("notebook: a short signature still shares the page number's row", () => {
  const l = lay(post("notebook", { pageNumber: "4" })),
    at = (key) => l.lines.find((x) => x.section === key).baseline;
  assert.equal(at("note"), at("handle"));
});

const item = (n) => Array.from({ length: n }, (_, i) => "Item " + i),
  stat = (n) => Array.from({ length: n }, (_, i) => ({ value: i + 1, label: "Label" }));
const arranged = (layout) => {
  const p = post("numbers");
  p.stats.layout = layout;
  return p;
};
test("batch: lists longer than the layout holds are refused", () => {
  assert.equal(batch.batchPost(post("notebook"), { items: item(12) }).items.length, 12);
  assert.equal(batch.batchPost(post("notebook"), { items: item(13) }), null);
  assert.equal(batch.batchPost(post("paper"), { body: "x", items: item(13) }), null);
  for (const [layout, room] of [["stack", 4], ["columns", 4], ["single", 1], ["compare", 2]]) {
    assert.equal(batch.batchPost(arranged(layout), { stats: stat(room) }).statistics.length, room, layout);
    assert.equal(batch.batchPost(arranged(layout), { statistics: stat(room + 1) }), null, layout);
    assert.match(batch.batchProblem(arranged(layout), { stats: stat(room + 1) }), /statistics/);
  }
  assert.match(batch.batchProblem(post("notebook"), { items: item(13) }), /items.*12/);
});
test("batch: malformed entries are refused, naming the field", () => {
  for (const bad of [5, null, "", "  ", [], {}, { label: "x" }, { text: 5 }, { text: "x", done: "yes" }, { text: "x", note: "lost" }]) {
    assert.equal(batch.batchPost(post("notebook"), { items: ["Fine", bad] }), null, JSON.stringify(bad));
    assert.match(batch.batchProblem(post("notebook"), { items: ["Fine", bad] }), /items.*2/);
  }
  for (const bad of [5, null, "7", [], {}, { value: {} }, { value: " " }, { value: null, label: "x" }, { value: 5, unit: "km" }, { value: 5, label: true }]) {
    assert.equal(batch.batchPost(post("numbers"), { statistics: [{ value: 1 }, bad] }), null, JSON.stringify(bad));
    assert.match(batch.batchProblem(post("numbers"), { statistics: [{ value: 1 }, bad] }), /statistics.*2/);
  }
  assert.equal(batch.batchPost(post("paper"), []), null);
  assert.match(batch.batchProblem(post("paper"), { body: 5 }), /body/);
  assert.equal(batch.batchPost(post("numbers"), { stats: stat(1), statistics: stat(2) }), null);
});
test("batch: the sample fits the chosen arrangement", () => {
  for (const [layout, room] of [["stack", 3], ["columns", 3], ["single", 1], ["compare", 2]])
    for (const entry of batch.batchSample(arranged(layout))) {
      assert.equal(entry.statistics.length, room, layout);
      assert.equal(batch.batchPost(arranged(layout), entry)?.statistics.length, room, layout);
      assert.equal("before" in entry, layout === "compare");
    }
});
test("batch: fields the template cannot show are named", () => {
  assert.deepEqual(batch.batchUnused(post("minimal"), { body: "x", intro: "y", titel: "z" }), ["titel", "intro"]);
  assert.deepEqual(batch.batchUnused(post("paper"), { body: "x", intro: "y", handle: "@me" }), []);
});
test("the editor still keeps statistics an arrangement hides", () => {
  const p = { ...arranged("single"), statistics: post("numbers").statistics };
  assert.equal(normalizePost(JSON.parse(JSON.stringify(p))).statistics.length, 3);
});

const notice = (p) => contrastNotice(p, lay(p));
/** One field of each template that is always drawn. */
const fill = (t, words) => {
  const p = post(t.id, t.id === "numbers" ? { closing: words } : t.id === "notebook" ? { items: [{ text: words, done: true }] } : { body: words });
  return p;
};
test("coloured words are checked in every template", () => {
  const weak = {};
  for (const t of templates) {
    weak[t.id] = ["lime", "teal", "white", "charcoal"].filter((name) => notice(fill(t, `Some [${name}:words] here`)));
    assert.equal(notice(fill(t, "Some words here")), "", t.id);
  }
  const light = ["lime", "white"],
    dark = ["teal", "charcoal"];
  assert.deepEqual(weak, {
    paper: light, lagoon: dark, blush: ["lime", "teal", "white"], midnight: dark, minimal: light,
    // Teal is 3.6:1 here, enough for type this large and heavy but not for small text.
    "midnight-bold": ["charcoal"],
    discovery: light, notebook: light, editorial: ["lime", "teal", "white"], numbers: light,
  });
  assert.match(notice(post("midnight-bold", { closing: "Some [teal:words] here" })), /teal/);
});
test("coloured words: the notice names them and looks behind labels", () => {
  assert.match(notice(post("minimal", { body: "[lime:x]" })), /lime/i);
  // The discovery label is a teal pill, where lime is clear and teal is not.
  assert.equal(notice(post("discovery", { category: "[lime:x]" })), "");
  assert.match(notice(post("discovery", { category: "[teal:x]" })), /teal/i);
});
test("coloured words change only when asked, and then read well", () => {
  for (const t of templates)
    for (const name of ["lime", "teal", "white", "charcoal"]) {
      const text = `*A* [${name}:word] and [${name}:two *more*]`,
        p = fill(t, text),
        before = structuredClone(p),
        weak = !!notice(p);
      const fixed = { ...p, ...contrast.correctInks(p, lay(p)) };
      assert.deepEqual(p, before);
      assert.equal(notice(fixed), "", `${t.id} ${name}`);
      if (!weak) assert.deepEqual(fixed, before);
      assert.equal(JSON.stringify(fixed).replace(/\[\w+:([^\][]+)\]/g, "$1"), JSON.stringify(before).replace(/\[\w+:([^\][]+)\]/g, "$1"));
    }
});

const tiktok = (patch) => post("discovery", { platform: "tiktok", height: 1920, fitSafe: true, ...patch });
const zones = (sizes, id = "tiktok") =>
  Object.entries(sizes).reduce((kit, [zone, size]) => setZone(kit, id, zone, size), defaultKit);
test("safe areas: impossible combinations are reported and not applied", () => {
  const tall = zones({ navigation: 700, caption: 700, username: 700 }),
    wide = zones({ buttons: 700 }),
    p = tiktok();
  p.padX = 300;
  for (const [kit, want] of [[tall, /tall/], [wide, /wide/]]) {
    assert.match(platforms.safeProblem(p, kit.zones), want);
    assert.deepEqual(lay(p, kit), lay({ ...p, fitSafe: false }, kit));
    const l = lay(p, normalizeKit(JSON.parse(JSON.stringify(kit))));
    assert(l.lines.every((x) => x.width <= WIDTH));
  }
});
test("safe areas: no zone can be set past the space a post needs", () => {
  for (const id of ["tiktok", "instagram-story"])
    for (const pads of [{}, { padX: 300, padY: 400 }, { padX: 0, padY: 0 }]) {
      const p = tiktok({ platform: id, ...pads });
      assert.equal(platforms.safeProblem(p, {}), "", "defaults");
      let kit = defaultKit;
      for (const z of platforms.platformOf(id).zones) {
        const most = platforms.zoneLimit(p, kit.zones, z.id);
        kit = setZone(kit, id, z.id, most);
        assert.equal(platforms.safeProblem(p, kit.zones), "", z.id);
        if (most < platforms.zoneSize[1])
          assert(platforms.safeProblem(p, setZone(kit, id, z.id, most + 2).zones), z.id);
      }
      assert(unitHeight(p) > 0);
    }
  for (const t of templates)
    for (const { id, height } of platforms.platforms)
      assert.equal(platforms.safeProblem(post(t.id, { platform: id, height, fitSafe: true }), {}), "", `${t.id} ${id}`);
});
