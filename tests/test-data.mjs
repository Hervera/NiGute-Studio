// Studio data: what an export holds, what an import refuses, and storing it.
import assert from "node:assert/strict";
import test from "node:test";
import { loadDraft, loadFavourites, loadKit, loadTemplates, storeAll } from "../src/lib/storage.ts";
import { packData, unpackData } from "../src/lib/studio-data.ts";
import { defaultKit } from "../src/model/kit.ts";
import { migrateV1 } from "../src/model/normalize.ts";
import { designOf, initial } from "../src/model/post.ts";
import { templates } from "../src/model/templates.ts";

const logo = "data:image/png;base64,iVBORw0KGgo=",
  kit = { ...defaultKit, name: "Ann", handles: { ...defaultKit.handles, x: "" }, logo, zones: { tiktok: { navigation: 200 } } },
  own = (t, i) => ({ id: "own-" + i, name: "Mine " + i, design: designOf({ ...initial, ...t.design }) }),
  data = { draft: { ...initial, title: "Muraho 👋" }, templates: templates.map(own), favourites: ["paper", "own-1"], kit };
/** The exported file with one thing changed. */
const changed = (change) => {
  const file = JSON.parse(packData(data));
  change(file.data, file);
  return JSON.stringify(file);
};

test("an export comes back exactly, for every template", () => {
  assert.deepEqual(unpackData(packData(data)).data, JSON.parse(JSON.stringify(data)));
  for (const t of templates) {
    const draft = { ...initial, ...t.example, ...t.design, template: t.id };
    assert.deepEqual(unpackData(packData({ ...data, draft })).data.draft, draft, t.id);
  }
  const old = migrateV1({ title: "Old", body: "Draft", font: "Arial", size: 72, center: true, theme: 2 });
  assert.deepEqual(unpackData(packData({ ...data, draft: old })).data.draft, old);
  assert.equal(unpackData(packData({ ...data, kit: { ...kit, logo: "" } })).data.kit.logo, "");
});
test("names longer than the app keeps do not make an export unusable", () => {
  const long = { ...kit, name: "n".repeat(200) };
  assert.equal(unpackData(packData({ ...data, kit: long })).data.kit.name.length, 80);
});
test("a file without newer settings is accepted", () => {
  const { draft } = unpackData(changed((d) => { delete d.draft.iconStyle; delete d.draft.signText; })).data;
  assert.deepEqual(draft.iconStyle, initial.iconStyle);
});
test("unusable files are refused, naming the part", () => {
  const refuse = (text, message) => assert.throws(() => unpackData(text), { message });
  refuse("{", /not valid JSON/);
  for (const text of ["null", "[]", '"x"', '[{"body":"a batch file"}]', '{"app":"other","version":1,"data":{}}'])
    refuse(text, /not a NiGute Studio data file/);
  refuse(changed((_, f) => (f.version = 2)), /newer version/);
  refuse(changed((_, f) => delete f.version), /which version/);
  for (const [change, part] of [
    [(d) => delete d.draft, /draft/],
    [(d) => delete d.draft.body, /draft\.body/],
    [(d) => (d.draft.title = 5), /draft\.title/],
    [(d) => (d.draft.styles.body.size = 1e9), /draft\.styles\.body\.size/],
    [(d) => (d.draft.background = "red"), /draft\.background/],
    [(d) => (d.draft.items = "x"), /draft\.items/],
    [(d) => (d.draft.surprise = 1), /draft\.surprise/],
    [(d) => delete d.templates, /templates/],
    [(d) => (d.templates[1] = null), /templates\[2\]/],
    [(d) => delete d.templates[0].design, /templates\[1\]\.design/],
    [(d) => (d.templates[0].design.kind = "poster"), /templates\[1\]\.design\.kind/],
    [(d) => (d.templates[1].id = d.templates[0].id), /same id/],
    [(d) => (d.favourites = [1]), /favourites/],
    [(d) => delete d.kit, /kit/],
    [(d) => delete d.kit.handles.x, /kit\.handles\.x/],
    [(d) => (d.kit.logo = "https://example.com/logo.png"), /kit\.logo/],
    [(d) => (d.kit.zones.tiktok.navigation = -5), /kit\.zones\.tiktok/],
  ])
    refuse(changed(change), new RegExp("^Nothing was imported[\\s\\S]*" + part.source));
});
test("storing replaces everything, or nothing when it does not fit", () => {
  const kept = new Map(),
    room = { left: Infinity };
  globalThis.localStorage = {
    getItem: (k) => kept.get(k) ?? null,
    removeItem: (k) => kept.delete(k),
    setItem(k, v) {
      const used = [...kept].reduce((n, [key, x]) => n + (key === k ? 0 : x.length), 0);
      if (used + v.length > room.left) throw Error("QuotaExceededError");
      kept.set(k, v);
    },
  };
  const before = { draft: { ...initial, title: "Before" }, templates: [], favourites: ["paper"], kit: defaultKit };
  kept.set("nigute-studio-v1", '{"title":"Oldest"}');
  assert(storeAll(before));
  const snapshot = JSON.stringify([...kept].sort());
  // Room for the draft but not for the templates after it.
  room.left = [...kept.values()].join("").length + 200;
  assert.equal(storeAll(data), false);
  assert.equal(JSON.stringify([...kept].sort()), snapshot);
  room.left = Infinity;
  assert(storeAll(data));
  assert.deepEqual([loadDraft(), loadTemplates(), loadFavourites(), loadKit()], [data.draft, data.templates, data.favourites, kit]);
  assert.equal(kept.get("nigute-studio-v1"), '{"title":"Oldest"}');
});
