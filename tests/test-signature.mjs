// Signatures: accounts, styles, icons, placement and platform exports, plus the
// batch gaps found in the second review. Each runs on a mock canvas.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { batchPost, batchProblem, batchUnused, captionHint } from "../src/model/batch.ts";
import { contrast, iconInk } from "../src/canvas/contrast.ts";
import { defaultKit, loadLogo, normalizeKit, ownUsername, signature, signModes } from "../src/model/kit.ts";
import { layoutPost } from "../src/canvas/layout.ts";
import { NIGUTE_WORDMARK } from "../src/model/logo.ts";
import { hasWords } from "../src/canvas/measure.ts";
import { rgb } from "../src/canvas/noise.ts";
import { normalizePost } from "../src/model/normalize.ts";
import { cutOff, outputProblems, platformPost } from "../src/model/outputs.ts";
import { platforms, safeMargins } from "../src/model/platforms.ts";
import { designOf, initial, unitHeight, WIDTH } from "../src/model/post.ts";
import { contrastNotice } from "../src/canvas/render.ts";
import { defaultIconStyle, networks, socials } from "../src/model/social.ts";
import { applyDesign, templateFor, templates } from "../src/model/templates.ts";

const ctx = {
  measureText(t) {
    return { width: [...t].length * parseFloat(this.font.match(/[\d.]+px/)[0]) * 0.5 };
  },
};
globalThis.Image = class {
  async decode() {
    [this.naturalWidth, this.naturalHeight] = this.src.match(/\d+x\d+/)[0].split("x").map(Number);
  }
};
const logoKit = { ...defaultKit, logo: "data:image/png;base64,30x10" };
await loadLogo(logoKit);
const json = (v) => JSON.parse(JSON.stringify(v));
const post = (id, patch = {}) => {
  const t = templateFor(id);
  return structuredClone({ ...initial, ...t.example, ...t.design, template: id, ...patch });
};
const lay = (p, kit) => layoutPost(ctx, p, kit);
const said = (patch, kit = logoKit) => signature({ ...initial, ...patch }, kit);
const icons = (l) => l.shapes.filter((s) => s.type === "social");
const handleLines = (l) => l.lines.filter((x) => x.section === "handle");

test("accounts: the NiGute defaults, and X in settings saved before it", () => {
  assert.deepEqual(defaultKit.handles, {
    instagram: "@nigute.guides", tiktok: "@nigute.guides", linkedin: "@nigute-guides", x: "@nigute_guides", website: "nigute.com",
  });
  assert.deepEqual(defaultKit.links, {
    instagram: "https://www.instagram.com/nigute.guides",
    tiktok: "https://www.tiktok.com/@nigute.guides",
    linkedin: "https://www.linkedin.com/showcase/nigute-guides",
    x: "https://x.com/nigute_guides",
    website: "https://www.nigute.com",
  });
  const old = normalizeKit({ name: "Mine", handles: { instagram: "@mine", tiktok: "", linkedin: "@li", website: "mine.org" }, zones: {} });
  assert.deepEqual(old.handles, { instagram: "@mine", tiktok: "", linkedin: "@li", x: "@nigute_guides", website: "mine.org" });
  assert.deepEqual(old.links, defaultKit.links);
  const own = { ...defaultKit, handles: { ...defaultKit.handles, x: "@me" }, links: { ...defaultKit.links, x: "" } };
  assert.deepEqual(normalizeKit(json(own)), own);
});
test("every style says what it should", () => {
  const u = "@nigute.guides", w = "nigute.com";
  const want = {
    username: [u, false, []],
    "icon-username": [u, false, ["instagram"]],
    "logo-username": [u, true, []],
    icon: ["", false, ["instagram"]],
    logo: ["", true, []],
    website: [w, false, []],
    "logo-website": [w, true, []],
    "icons-website": [w, false, ["x", "tiktok"]],
    text: ["Hello", false, []],
    none: ["", false, []],
  };
  assert.deepEqual(Object.keys(want).sort(), signModes.map(([id]) => id).sort());
  for (const [signMode, [text, logo, list]] of Object.entries(want))
    assert.deepEqual(said({ signMode, signText: "Hello", signIcons: ["x", "tiktok"] }), { text, logo, icons: list }, signMode);
  assert.equal(initial.signMode, "username");
  assert.equal(initial.signPlatform, "auto");
});
test("automatic follows the output; a chosen platform does not", () => {
  for (const p of platforms) {
    const size = { platform: p.id, width: p.width, height: p.height, signMode: "icon-username" };
    assert.deepEqual(said(size), { text: defaultKit.handles[p.handle], logo: false, icons: [p.handle] });
    for (const id of networks)
      assert.deepEqual(said({ ...size, signPlatform: id }), { text: defaultKit.handles[id], logo: false, icons: [id] });
    assert.equal(said({ ...size, signPlatform: "website" }).text, "nigute.com");
    assert.equal(said({ ...size, signPlatform: "custom", handle: "@me" }).text, "@me");
  }
  assert.equal(said({ signPlatform: "x" }).text, "@nigute_guides");
});
test("typing a username keeps the icon that was shown", () => {
  for (const id of ["auto", ...networks, "website"]) {
    const p = { ...initial, signMode: "icon-username", signPlatform: id },
      typed = { ...p, ...ownUsername(p, "@me") };
    assert.deepEqual(signature(typed, defaultKit), { ...signature(p, defaultKit), text: "@me" }, id);
    assert.deepEqual(ownUsername(typed, "@me2").signIcon, typed.signIcon);
  }
});
test("switching the signature platform moves nothing else", () => {
  for (const t of templates)
    for (const { id, height } of platforms) {
      const p = post(t.id, { platform: id, height, fitSafe: true, signMode: "icon-username" }),
        rest = (q) => {
          const l = lay(q);
          return [l.lines.filter((x) => x.section !== "handle"), l.shapes.filter((s) => s.type !== "social"), l.sizes, l.height];
        };
      const first = rest(p);
      for (const signPlatform of networks) {
        const q = { ...p, signPlatform };
        assert.deepEqual(rest(q), first, `${t.id} ${id} ${signPlatform}`);
        assert.deepEqual([q.width, q.height, safeMargins(q, {})], [p.width, p.height, safeMargins(p, {})]);
      }
    }
});
test("older drafts keep the signature they had", () => {
  const base = { title: "T", body: "B", platform: "linkedin-portrait", handle: "@old" };
  const is = (v, signPlatform, text) => {
    const p = normalizePost(v);
    assert.equal(p.signPlatform, signPlatform);
    assert.equal(signature(p, defaultKit).text, text);
    assert.deepEqual(normalizePost(json(p)), p);
    assert(!("autoHandle" in p));
  };
  is({ ...base, autoHandle: true }, "auto", "@nigute-guides");
  is({ ...base, autoHandle: false }, "custom", "@old");
  is(base, "custom", "@old");
  is({ ...base, autoHandle: false, signPlatform: "x" }, "x", "@nigute_guides");
  for (const signMode of ["username", "website", "logo", "logo-username", "logo-website", "none"])
    assert.equal(normalizePost({ ...base, signMode }).signMode, signMode);
  const bad = normalizePost({ signPlatform: "myspace", signIcon: 4, signMode: "x", signText: 5, signIcons: ["x", "x", "fax", null, "tiktok"], iconStyle: { ink: "pink", size: 1e9, gap: -4, align: 2, opacity: "1", color: "red" } });
  assert.deepEqual(
    [bad.signPlatform, bad.signIcon, bad.signMode, bad.signText, bad.signIcons, bad.iconStyle],
    ["custom", "auto", "username", "", ["x", "tiktok"], { ...defaultIconStyle, size: 250, gap: 0 }],
  );
});
test("signature settings belong to the post, never to a template", () => {
  const p = post("paper", { signPlatform: "x", signMode: "icon-username", signIcons: ["x"], iconStyle: { ...defaultIconStyle, size: 120 } });
  for (const key of ["signPlatform", "signIcon", "signMode", "signText", "signIcons", "iconStyle", "handle"]) {
    assert(!(key in designOf(p)), key);
    for (const t of templates) assert.deepEqual(applyDesign(p, t.design, t.id)[key], p[key]);
  }
});

test("the NiGute icon is included, and can be replaced or removed for good", () => {
  assert.equal(defaultKit.logo, "data:image/png;base64," + readFileSync("icons/nigute.png").toString("base64"));
  assert.equal(NIGUTE_WORDMARK, "data:image/png;base64," + readFileSync("icons/nigute-wordmark.png").toString("base64"));
  const { links, ...older } = defaultKit;
  assert.equal(normalizeKit({ ...older, logo: "" }).logo, defaultKit.logo);
  assert.equal(normalizeKit({ ...defaultKit, logo: "" }).logo, "");
  assert.equal(normalizeKit({ ...older, logo: logoKit.logo }).logo, logoKit.logo);
  assert.equal(normalizeKit(null).logo, defaultKit.logo);
});
test("icons are the published artwork", () => {
  for (const id of networks) {
    const svg = readFileSync(`icons/${id}.svg`, "utf8"),
      [x, y, size] = socials[id].box;
    assert.equal(svg.match(/ d="([^"]+)"/)[1], socials[id].path, id);
    assert.equal(svg.match(/viewBox="([^"]+)"/)[1], `${x} ${y} ${size} ${size}`, id);
  }
});
test("icons line up with the capitals, also beside wrapped text", () => {
  const long = "@a.rather.long.username.that.cannot.fit.beside.an.icon.on.one.line.of.the.picture.at.all";
  for (const handle of ["@me", long])
    for (const align of ["top", "middle", "bottom"])
      for (const size of [60, 100, 250])
        for (const side of ["left", "center", "right"]) {
          const p = post("minimal", { signPlatform: "custom", handle, signMode: "icon-username", iconStyle: { ...defaultIconStyle, align, size } });
          p.styles.handle.align = side;
          const l = lay(p),
            [icon] = icons(l),
            rows = handleLines(l),
            top = rows[0].baseline - rows[0].size * 0.7,
            foot = rows.at(-1).baseline,
            at = { top: icon.y - top, middle: icon.y + icon.size / 2 - (top + foot) / 2, bottom: icon.y + icon.size - foot }[align],
            name = [handle.length, align, size, side].join();
          assert(Math.abs(at) < 0.001, name);
          assert(handle === "@me" ? rows.length === 1 : rows.length > 1, name);
          for (const r of rows) {
            assert(r.x >= icon.x + icon.size + defaultIconStyle.gap * 0.5, name);
            assert(Math.abs(r.x - rows[0].x) < 0.001, name);
            assert(r.x + r.width <= WIDTH - p.padX + 1, name);
          }
          assert(icon.x >= p.padX - 0.001, name);
        }
});
test("on ruled paper an icon signature sits on the same rule as plain text", () => {
  const at = (signMode) => handleLines(lay(post("notebook", { signMode, pageNumber: "4" })))[0].baseline;
  assert(Math.abs(at("icon-username") - at("username")) < 0.01);
  assert(Math.abs(at("icons-website") - at("username")) < 0.01);
});
test("icon size, spacing, order and opacity are applied", () => {
  const p = post("minimal", { signMode: "icons-website", signIcons: ["x", "instagram", "linkedin"], iconStyle: { ...defaultIconStyle, size: 150, gap: 40, between: 30, opacity: 50 } }),
    l = lay(p),
    row = icons(l),
    [line] = handleLines(l),
    size = line.size * 1.5;
  assert.deepEqual(row.map((s) => s.network), ["x", "instagram", "linkedin"]);
  row.forEach((s, i) => {
    assert(Math.abs(s.size - size) < 0.01 && s.opacity === 0.5);
    assert(Math.abs(s.x - row[0].x - i * (size + 30)) < 0.01);
  });
  assert(Math.abs(line.x - (row[2].x + size + 40)) < 0.01);
});
test("brand colours are the default, and a saved choice is kept", () => {
  assert.equal(defaultIconStyle.ink, "brand");
  assert.equal(initial.signMode, "username");
  for (const old of [{}, { iconStyle: {} }, { iconStyle: { ink: "pink", size: 120 } }])
    assert.equal(normalizePost(old).iconStyle.ink, "brand");
  for (const ink of ["brand", "mono", "custom"])
    assert.equal(normalizePost({ iconStyle: { ink, color: "#9B3643" } }).iconStyle.ink, ink);
  for (const t of templates)
    for (const signMode of ["icon-username", "icons-website"]) {
      const p = post(t.id, { signMode }),
        l = lay(p),
        clearer = contrast(rgb("#000000"), rgb(p.background)) > contrast(rgb("#FFFFFF"), rgb(p.background)) ? "#000000" : "#FFFFFF";
      for (const s of icons(l))
        assert(s.color === clearer || (s.network === "linkedin" && s.color === "#0A66C2" && contrast(rgb(s.color), rgb(p.background)) >= 4.5), `${t.id} ${s.network} ${s.color}`);
      // The text keeps the template's colour.
      assert(handleLines(l).every((x) => x.color === undefined), t.id);
      assert.equal(p.styles.handle.color, t.design.styles.handle.color);
    }
  assert.equal(iconInk(post("paper"), "website"), templateFor("paper").design.styles.handle.color);
});
test("icon colours: clear by default, and marks with colour rules keep to them", () => {
  for (const t of templates)
    for (const signMode of ["icon", "icon-username", "icons-website"])
      for (const ink of ["mono", "brand"]) {
        const p = post(t.id, { signMode, iconStyle: { ...defaultIconStyle, ink } });
        assert.equal(contrastNotice(p, lay(p)), "", `${t.id} ${signMode} ${ink}`);
        for (const id of networks) {
          const seen = iconInk(p, id);
          if (ink === "mono") assert.equal(seen, p.styles.handle.color);
          else assert([socials[id].color, "#000000", "#FFFFFF"].includes(seen));
          assert(contrast(rgb(seen), rgb(p.background)) >= 3, `${t.id} ${id}`);
        }
      }
  const p = post("paper", { signMode: "icon", iconStyle: { ...defaultIconStyle, ink: "custom", color: "#9B3643" } });
  assert.deepEqual(networks.map((id) => iconInk(p, id)), ["#9B3643", "#000000", "#000000", "#000000"]);
  assert.equal(iconInk({ ...post("paper"), iconStyle: { ...defaultIconStyle, ink: "brand" } }, "linkedin"), "#0A66C2");
  assert.equal(iconInk({ ...post("lagoon"), iconStyle: { ...defaultIconStyle, ink: "brand" } }, "x"), "#FFFFFF");
  const faint = { ...p, iconStyle: { ...defaultIconStyle, opacity: 20 } };
  assert.match(contrastNotice(faint, lay(faint)), /icons are hard to see/);
});

const box = (s) => ({ x: s.x, y: s.y, width: s.width ?? s.size, height: s.height ?? s.size }),
  lineBox = (l) => ({ x: l.x, y: l.baseline - l.size * 0.7, width: l.width, height: l.size * 0.9 }),
  meet = (a, b) => a.x + 0.01 < b.x + b.width && b.x + 0.01 < a.x + a.width && a.y + 0.01 < b.y + b.height && b.y + 0.01 < a.y + a.height;
test("signatures never touch content, page numbers, logos or safe areas", () => {
  const long = "@a.rather.long.username.that.nearly.fills.the.page.and.then.goes.on";
  let wrapped = 0;
  for (const t of templates)
    for (const [signMode] of signModes)
      for (const handle of ["@me", long])
        for (const align of ["left", "center", "right"])
          for (const corner of ["none", "left", "right"])
            for (const [platform, height] of [["instagram-square", 1080], ["tiktok", 1920]]) {
              const p = post(t.id, {
                platform, height, fitSafe: true, signMode, handle, signPlatform: "custom", signText: handle,
                pageNumber: t.id === "notebook" ? "Page 12" : "",
                iconStyle: { ...defaultIconStyle, size: 180 },
              });
              p.styles.handle.align = align;
              p.decor.logo = corner;
              const l = lay(p, logoKit),
                name = [t.id, signMode, handle.length, align, corner, platform].join();
              if (l.overflow !== "none") {
                assert(height === 1080, name);
                continue;
              }
              const logos = l.shapes.filter((s) => s.type === "logo"),
                cornered = corner === "none" ? [] : [logos.pop()],
                sign = [...handleLines(l).map(lineBox), ...icons(l).map(box), ...logos.map(box)],
                others = [...l.lines.filter((x) => x.section !== "handle").map(lineBox), ...cornered.map(box)],
                edge = safeMargins(p, {});
              assert.equal(!!l.signature, sign.length > 0, name);
              if (handleLines(l).length > 1) wrapped++;
              for (const s of sign) {
                for (const o of others) assert(!meet(s, o), name);
                assert(s.x >= p.padX - 1 && s.x + s.width <= WIDTH - edge.right + 1, name);
                assert(s.y >= edge.top - 1 && s.y + s.height <= unitHeight(p) - edge.bottom + 12, name);
              }
              for (const c of cornered)
                for (const o of l.lines.map(lineBox)) assert(!meet(box(c), o), name);
            }
  assert(wrapped > 50);
});
test("a row of large icons stays inside a narrow column", () => {
  const p = post("notebook", { signMode: "icons-website", iconStyle: { ...defaultIconStyle, size: 250, between: 80, gap: 80 } });
  p.styles.handle.size = 120;
  p.padX = 300;
  const l = lay(p);
  assert.equal(icons(l).length, 4);
  for (const s of icons(l)) assert(s.x >= 299 && s.x + s.size <= 781);
  for (const s of handleLines(l)) assert(s.x + s.width <= 781);
});

test("platform exports: dimensions and signatures", () => {
  const p = post("paper", { signPlatform: "custom", handle: "@me" }),
    before = structuredClone(p),
    size = (id, sizing, from = p) => {
      const q = platformPost(from, id, sizing);
      assert.equal(signature(q, defaultKit).text, defaultKit.handles[id]);
      return `${q.platform} ${q.width}x${q.height} ${q.fitSafe}`;
    };
  for (const id of networks) assert.equal(size(id, "same"), "instagram-portrait 1080x1350 false");
  assert.deepEqual(networks.map((id) => size(id, "preset")), [
    "instagram-portrait 1080x1350 false", "tiktok 1080x1920 true", "linkedin-portrait 1080x1350 false", "instagram-portrait 1080x1350 false",
  ]);
  // A format already made for the platform is kept, and X keeps whatever is in use.
  const square = { ...p, platform: "instagram-square", height: 1080 };
  assert.equal(size("instagram", "preset", square), "instagram-square 1080x1080 false");
  const custom = { ...p, platform: "custom", width: 1200, height: 630 };
  assert.equal(size("x", "preset", custom), "custom 1200x630 false");
  assert.equal(size("linkedin", "preset", custom), "linkedin-portrait 1080x1350 false");
  assert.deepEqual(p, before);
});
test("platform exports: TikTok clears its safe areas wherever the post started", () => {
  for (const t of templates) {
    const places = [
      { platform: "instagram-portrait", height: 1350, fitSafe: false },
      { platform: "tiktok", height: 1920, fitSafe: false },
      { platform: "tiktok", height: 1920, fitSafe: true },
    ].map((start) => {
      const p = post(t.id, { signMode: "icon-username", ...start }),
        before = structuredClone(p),
        made = platformPost(p, "tiktok", "preset"),
        { signature: at } = lay(made);
      assert.deepEqual([made.platform, made.width, made.height, made.fitSafe], ["tiktok", 1080, 1920, true]);
      assert(at.y + at.height <= 1920 - 400, `${t.id} ${at.y}`);
      // The same dimensions keep the choice made for the canvas.
      assert.equal(platformPost(p, "tiktok", "same").fitSafe, p.fitSafe);
      assert.deepEqual(p, before);
      return at;
    });
    assert.deepEqual(places[1], places[0], t.id);
    assert.deepEqual(places[2], places[0], t.id);
  }
  // X has no format, so the canvas and its choice stay.
  const p = post("discovery", { platform: "tiktok", height: 1920, fitSafe: false });
  assert.equal(platformPost(p, "x", "preset").fitSafe, false);
  const story = platformPost({ ...p, platform: "instagram-story" }, "instagram", "preset");
  assert.deepEqual([story.platform, story.height, story.fitSafe], ["instagram-story", 1920, true]);
});
test("signature icons and logos must be whole to be exported", async () => {
  const tall = { ...defaultKit, logo: "data:image/png;base64,10x90" };
  await loadLogo(tall);
  // Only artwork is too large here: there is hardly any text.
  const small = (patch, change = () => {}) => {
    const p = post("discovery", {
      platform: "custom", width: 1080, height: 400, smartFit: false,
      title: "Hi", body: "", category: "", closing: "", ...patch,
    });
    p.decor.icon = "none";
    p.styles.title = { ...p.styles.title, size: 24, before: 0, after: 0 };
    change(p);
    return p;
  };
  const big = (p) => (p.styles.handle.size = 150),
    large = { ...defaultIconStyle, size: 225 };
  const cases = [
    ["icon", small({ signMode: "icon", iconStyle: large }, big), logoKit],
    ["icon row", small({ signMode: "icons-website", iconStyle: large }, big), logoKit],
    ["signature logo", small({ signMode: "logo" }, big), tall],
    ["corner logo", small({ signMode: "none", padY: 350 }, (p) => (p.decor.logo = "right")), logoKit],
  ];
  for (const [name, p, kit] of cases) {
    const l = lay(p, kit);
    assert.equal(l.overflow, "canvas", name);
    assert.match(cutOff(p, l), /would be cut off/, name);
    assert(outputProblems(p, l, kit).some((x) => /cut off/.test(x)), name);
  }
  // The case from the review, where the headline is cut off as well.
  const found = post("discovery", { platform: "custom", width: 1080, height: 400, smartFit: false, signMode: "icon", iconStyle: { ...defaultIconStyle, size: 250 } });
  found.styles.handle.size = 150;
  assert.equal(Math.round(icons(lay(found))[0].y), -63);
  assert.notEqual(outputProblems(found, lay(found), logoKit).length, 0);
  const [, p] = cases[0];
  assert.equal(lay(p, logoKit).artworkCut, true);
  assert.match(cutOff(p, lay(p, logoKit)), /signature icon or logo does not fit in 1080 × 400/);
  // At a sensible size nothing is reported, and decoration may leave the picture.
  for (const signMode of ["icon", "logo", "icons-website"]) assert.equal(cutOff(small({ signMode }), lay(small({ signMode }), logoKit)), "");
  const quote = post("editorial", { platform: "custom", width: 1080, height: 400, smartFit: false, quote: "", title: "", body: "Hi", signMode: "none" });
  assert(!lay(quote, logoKit).artworkCut);
  // Text that is cut off is still what the message is about.
  const long = post("paper", { body: "long text ".repeat(300), signMode: "logo" });
  assert.equal(lay(long, logoKit).artworkCut, undefined);
});
test("platform exports: overflow and missing assets are reported", () => {
  const found = (patch, kit = defaultKit) => {
    const p = { ...post("paper"), ...patch };
    return outputProblems(p, lay(p, kit), kit).join(" ");
  };
  for (const [signMode] of signModes)
    assert.equal(found({ signMode, signText: "Hi" }, logoKit), "", signMode);
  assert.match(found({ body: "long text ".repeat(300) }), /too tall for 1080 × 1350/);
  assert.match(found({ signMode: "logo" }, { ...defaultKit, logo: "" }), /needs a logo/);
  assert.match(found({ signMode: "logo" }, { ...defaultKit, logo: "data:image/png;base64,broken" }), /could not be read/);
  const blank = { ...defaultKit, handles: { ...defaultKit.handles, x: " ", website: "*" } };
  assert.match(found({ signPlatform: "x" }, blank), /no username is saved for X/);
  assert.match(found({ signMode: "website" }, blank), /no website/);
  assert.match(found({ signMode: "text" }), /custom signature text is empty/);
  assert.match(found({ signMode: "icons-website", signIcons: [] }), /no social media icons/);
  const tight = { ...defaultKit, zones: { tiktok: { navigation: 700, caption: 700, username: 700 } } };
  assert.match(found({ platform: "tiktok", height: 1920, fitSafe: true }, tight), /safe areas/);
});

test("batch: content of formatting marks alone is refused", () => {
  for (const bad of ["*", "**", "==", "====", "* *", "[teal: ]", "[teal:*]", "\u200b", "*\u200b*"]) {
    assert(!hasWords(bad), JSON.stringify(bad));
    for (const item of [bad, { text: bad }]) {
      assert.equal(batchPost(post("notebook"), { items: [item] }), null, JSON.stringify(bad));
      assert(batchProblem(post("notebook"), { items: ["Fine", item] }).includes("items, number 2"));
    }
    for (const key of ["title", "closing", "handle", "before"])
      assert(batchProblem(post("paper"), { body: "Fine", [key]: bad }).startsWith(key), key);
    assert(batchProblem(post("paper"), { body: bad }));
    for (const stat of [{ value: bad }, { value: 5, label: bad }, { value: 5, detail: bad }])
      assert.match(batchProblem(post("numbers"), { statistics: [stat] }), /statistics, number 1/);
  }
  for (const good of ["*a*", "5", "—", "?", "[teal:word]", "🎉", "2 * 3", "____"]) {
    assert(hasWords(good), good);
    assert(batchPost(post("notebook"), { items: [good] }), good);
  }
  // Emphasis may open in the prefix and close in the suffix.
  assert(batchPost(post("numbers"), { statistics: [{ prefix: "*", value: 5, suffix: "*" }] }));
  assert(batchPost(post("paper"), { body: "Fine", title: "" }));
});
test("batch: null statistics are refused", () => {
  for (const name of ["statistics", "stats"]) {
    assert.match(batchProblem(post("numbers"), { title: "Fine", [name]: null }), /statistics.*must be a list/);
    assert.equal(batchPost(post("numbers"), { title: "Fine", [name]: null }), null);
  }
  assert.match(batchProblem(post("notebook"), { title: "Fine", items: null }), /items must be a list/);
  assert(batchPost(post("numbers"), { title: "Fine" }));
});
test("batch: labels the layout cannot show are reported", () => {
  const two = [{ value: 1, label: "a" }, { value: 2, label: "b" }],
    numbers = (layout) => {
      const p = post("numbers");
      p.stats.layout = layout;
      return p;
    },
    labels = { before: "Then", after: "Now" };
  assert.deepEqual(batchUnused(numbers("compare"), { statistics: two, ...labels }), []);
  assert.deepEqual(batchUnused(numbers("compare"), { statistics: two.slice(1), ...labels }), ["before", "after"]);
  for (const layout of ["stack", "columns"])
    assert.deepEqual(batchUnused(numbers(layout), { statistics: two, ...labels }), ["before", "after"]);
  assert.deepEqual(batchUnused(numbers("single"), { statistics: two.slice(1), after: "Now" }), ["after"]);
  for (const id of ["paper", "notebook"])
    assert.deepEqual(batchUnused(post(id), { title: "x", body: "y", before: "Then" }), id === "paper" ? ["before"] : batchUnused(post(id), { title: "x", body: "y" }).concat("before"));
  assert.deepEqual(batchUnused(numbers("stack"), { statistics: two, before: "" }), []);
  assert.match(captionHint(["before"]), /two statistics/);
  assert.equal(captionHint(["intro"]), "");
});
test("batch: an entry's own username keeps the chosen icon", () => {
  const p = post("paper", { signPlatform: "x", signMode: "icon-username" }),
    made = batchPost(p, { body: "b", handle: "@z" });
  assert.deepEqual(signature(made, defaultKit), { text: "@z", logo: false, icons: ["x"] });
  assert.equal(signature(batchPost(p, { body: "b" }), defaultKit).text, "@nigute_guides");
});
