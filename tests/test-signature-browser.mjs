// Signatures in the built file: the platform list, every style against its
// export, icon alignment in real pixels, platform ZIPs and batch messages.
import assert from "node:assert/strict";
import test, { after } from "node:test";
import JSZip from "jszip/dist/jszip.min.js";
import { signModes } from "../src/model/kit.ts";
import { initial } from "../src/model/post.ts";
import { networks } from "../src/model/social.ts";
import { templateFor, templates } from "../src/model/templates.ts";
import { asUrl, browser, difference, download, draft, engine, errors, group, info, open, preview, ready, tab } from "./test-page.mjs";

after(() => browser.close());
const handles = { instagram: "@nigute.guides", tiktok: "@nigute.guides", linkedin: "@nigute-guides", x: "@nigute_guides" };
// A plain 40 × 20 rectangle.
const LOGO = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACgAAAAUCAYAAAD/Rn+7AAAAM0lEQVR4nO3OMQ0AAAjAMFRhAJmIBRVkHDv6NzprPgs6YNAgHTBokA4YNEgHDBqkAwavLXDAe7tsCRJcAAAAAElFTkSuQmCC";
const names = { auto: "Automatic", instagram: "Instagram", tiktok: "TikTok", linkedin: "LinkedIn", x: "X", website: "Website", custom: "Custom" };
const post = (id, patch = {}) => {
  const t = templateFor(id);
  return { ...initial, ...t.example, ...t.design, template: id, ...patch };
};
const show = (page, mode) => page.getByLabel("Show", { exact: true }).selectOption(mode);
const username = (page) => page.getByLabel("Username", { exact: true });
async function sign(page, id) {
  await page.click(".picker summary");
  await page.locator(".picker label", { hasText: new RegExp(`^${names[id]}`) }).click();
  await page.waitForSelector(".picker:not([open])");
}
const exported = async (page) => asUrl(await download(page, () => page.click("header >> text=Export PNG")));
const same = async (page, a, b, name) => assert.equal(await difference(page, a, b), 0, name);
const load = async (page, d) => {
  await page.evaluate((v) => localStorage.setItem("nigute-studio-v2", JSON.stringify(v)), d);
  await page.reload();
  await ready(page);
};
/** The close-up must be a piece of the real picture. */
const closeUpIsReal = async (page) => {
  await ready(page);
  return page.evaluate(() => {
    const pixels = (c) => c.getContext("2d").getImageData(0, 0, c.width, c.height),
      a = pixels(document.querySelector(".close-up canvas")),
      b = pixels(document.querySelector(".frame canvas"));
    const row = (at) => a.data.subarray(at * a.width * 4, (at + 1) * a.width * 4),
      fits = (x, y, at) => {
        const r = row(at),
          from = (y * b.width + x) * 4;
        for (let i = 0; i < r.length; i++) if (r[i] !== b.data[from + i]) return false;
        return true;
      };
    // The middle row crosses the signature, so it is found in few places.
    const middle = a.height >> 1;
    for (let y = 0; y <= b.height - a.height; y++)
      for (let x = 0; x <= b.width - a.width; x++)
        if (fits(x, y + middle, middle) && [...Array(a.height).keys()].every((at) => fits(x, y + at, at)))
          return true;
    return false;
  });
};
const openPlatforms = (page) => page.click("header button:has-text('Platforms')");
const exportZip = (page) => page.click("dialog[open] >> text=Export ZIP");
const status = (page, want) =>
  page.waitForFunction((w) => new RegExp(w).test(document.querySelector("dialog[open] [role=status]").textContent), want.source, { timeout: 10000 });

// Each Firefox page is a browser of its own, so only a few start together.
test("signatures", { concurrency: engine === "firefox" ? 4 : true }, async (t) => {
  await Promise.all([
    t.test("the platform list changes only the signature", async () => {
      const page = await open();
      assert.match(await page.getAttribute(".picker summary", "aria-label"), /Automatic \(Instagram\)/);
      assert.equal(await page.locator(".picker label svg").count(), 7);
      const plain = await preview(page);
      await show(page, "icon-username");
      const { handle, signPlatform, signIcon, ...rest } = await draft(page);
      for (const id of networks) {
        await sign(page, id);
        assert.equal(await username(page).inputValue(), handles[id]);
        assert.match(await info(page), /^1080 × 1350 px/);
        const { handle: _, signPlatform: now, signIcon: __, ...kept } = await draft(page);
        assert.equal(now, id);
        assert.deepEqual(kept, rest);
      }
      // A chosen platform stays when the output changes; automatic follows it.
      await page.selectOption("[aria-label=Platform]", "linkedin-square");
      assert.equal(await username(page).inputValue(), handles.x);
      await sign(page, "auto");
      assert.equal(await username(page).inputValue(), handles.linkedin);
      await page.selectOption("[aria-label=Platform]", "instagram-portrait");
      await sign(page, "website");
      assert.equal(await username(page).inputValue(), "nigute.com");
      // Typing makes the username your own; undo and redo step through it.
      await sign(page, "x");
      const x = await preview(page);
      await username(page).fill("@mine");
      assert.match(await page.getAttribute(".picker summary", "aria-label"), /Custom/);
      const mine = await preview(page);
      await page.click("[aria-label=Undo]");
      await same(page, x, await preview(page), "undo");
      await page.click("[aria-label=Redo]");
      await same(page, mine, await preview(page), "redo");
      await sign(page, "auto");
      await sign(page, "custom");
      assert.equal(await username(page).inputValue(), "@mine");
      await sign(page, "auto");
      await show(page, "username");
      await same(page, plain, await preview(page), "back to the start");
    }),
    t.test("the platform list works from the keyboard", async () => {
      const page = await open();
      await page.focus(".picker summary");
      await page.keyboard.press("Enter");
      await page.waitForSelector(".picker[open]");
      await page.locator(".picker input").first().focus();
      await page.keyboard.press("ArrowDown");
      assert.equal((await draft(page)).signPlatform, "instagram");
      assert(await page.locator(".picker[open]").count());
      await page.keyboard.press("Escape");
      assert.equal(await page.locator(".picker[open]").count(), 0);
      assert(await page.evaluate(() => document.activeElement.matches(".picker summary")));
    }),
    ...[templates.slice(0, 2), templates.slice(2, 4), templates.slice(4, 7), templates.slice(7)].map((list, part) =>
      t.test(`preview, close-up and export agree: ${list.map((x) => x.name).join(", ")}`, async () => {
        const page = await open({ "nigute-studio-kit": { logo: LOGO } });
        for (const [i, { id }] of list.entries()) {
          await load(page, post(id, { signPlatform: "x", signText: "A line of my own" }));
          const before = await preview(page);
          for (const [n, [mode]] of signModes.entries()) {
            await show(page, mode);
            if (mode === "none") {
              assert.match(await page.textContent(".close-up"), /Nothing is drawn/);
              continue;
            }
            assert(await closeUpIsReal(page), `${id} ${mode}`);
            if (mode !== "username") assert((await difference(page, before, await preview(page))) > 50, `${id} ${mode}`);
            // Each style is exported on some template of every part.
            if (n % 3 === (i + part) % 3) await same(page, await preview(page), await exported(page), `${id} ${mode}`);
          }
        }
      }),
    ),
    t.test("icons sit level with the capitals in real pixels", async () => {
      const page = await open();
      for (const align of ["top", "middle", "bottom"])
        for (const size of [100, 200]) {
          const p = structuredClone(post("minimal", {
            signMode: "icon-username", signPlatform: "custom", signIcon: "linkedin", handle: "HHHH",
            iconStyle: { ink: "mono", color: "", size, gap: 30, between: 16, align, opacity: 100 },
          }));
          p.texture.on = false;
          p.styles.handle.align = "left";
          await load(page, p);
          // LinkedIn's mark fills its square, so its edges are easy to find.
          const [icon, text] = await page.evaluate(([x, wide]) => {
            const c = document.querySelector(".close-up canvas"),
              { data, width, height } = c.getContext("2d").getImageData(0, 0, c.width, c.height),
              dark = (px, py) => Math.abs(data[(py * width + px) * 4] - data[0]) > 90;
            let from = 0;
            while (![...Array(height).keys()].some((y) => dark(from, y))) from++;
            const span = (a, b) => {
              const rows = [...Array(height).keys()].filter((y) => {
                for (let px = a; px < b; px++) if (dark(px, y)) return true;
                return false;
              });
              return [rows[0], rows.at(-1)];
            };
            return [span(from, from + wide), span(from + wide + 15, width)];
          }, [0, Math.round((p.styles.handle.size * size) / 100)]);
          const off = { top: icon[0] - text[0], middle: (icon[0] + icon[1] - text[0] - text[1]) / 2, bottom: icon[1] - text[1] }[align];
          assert(Math.abs(off) <= 1.5, `${align} ${size}: ${off}`);
        }
    }),
    t.test("the icon row: which icons, their order and their settings", async () => {
      const page = await open();
      await show(page, "icons-website");
      const all = await preview(page);
      await page.click("[aria-label='Move X earlier']");
      await page.locator(".icon-row").getByLabel("TikTok", { exact: true }).uncheck();
      assert.deepEqual((await draft(page)).signIcons, ["instagram", "x", "linkedin"]);
      assert.notEqual(await preview(page), all);
      const settings = group(page, "Icon settings");
      await settings.locator("summary").click();
      let last = await preview(page);
      for (const [label, value] of [["Icon size (% of text)", "160"], ["Space before the text (px)", "40"], ["Space between icons (px)", "40"], ["Icon opacity (%)", "60"]]) {
        await settings.getByLabel(label, { exact: true }).fill(value);
        assert.notEqual(await preview(page), last, label);
        last = await preview(page);
      }
      await settings.getByLabel("Icon colour").selectOption("mono");
      assert.notEqual(await preview(page), last);
      await same(page, await preview(page), await exported(page), "export");
      const saved = await draft(page);
      await page.reload();
      await ready(page);
      assert.deepEqual(await draft(page), saved);
    }),
    t.test("older drafts, accounts and templates keep working", async () => {
      const { signPlatform, signIcon, signText, signIcons, iconStyle, ...old } = post("lagoon", { handle: "@old", platform: "linkedin-portrait" });
      const page = await open({
        "nigute-studio-v2": { ...old, autoHandle: false },
        "nigute-studio-kit": { name: "Mine", handles: { instagram: "@mine", tiktok: "@mine", linkedin: "@li", website: "mine.org" }, logo: "", zones: {} },
        "nigute-studio-templates": [{ id: "custom-1", name: "My own", design: templateFor("editorial").design }],
      });
      assert.equal(await username(page).inputValue(), "@old");
      await show(page, "icon-username");
      await load(page, { ...old, autoHandle: true });
      assert.equal(await username(page).inputValue(), "@li");
      await sign(page, "x");
      assert.equal(await username(page).inputValue(), "@nigute_guides");
      await tab(page, "Style");
      const brand = group(page, "Brand and signatures");
      await brand.locator("summary").click();
      assert.equal(await brand.getByLabel("X", { exact: true }).inputValue(), "@nigute_guides");
      assert.equal(await brand.getByLabel("X address").inputValue(), "https://x.com/nigute_guides");
      await brand.getByLabel("X", { exact: true }).fill("@changed");
      // A template of one's own takes the look and leaves the signature alone.
      await group(page, "Templates").locator("summary").click();
      await group(page, "Templates").locator("select").selectOption("custom-1");
      await page.reload();
      await ready(page);
      assert.equal(await username(page).inputValue(), "@changed");
      await show(page, "icon-username");
      assert(await closeUpIsReal(page));
      await same(page, await preview(page), await exported(page), "custom template");
    }),
    t.test("platform ZIPs hold checked pictures and leave the draft alone", async () => {
      const page = await open();
      await show(page, "icon-username");
      await username(page).fill("@mine");
      const before = await draft(page),
        shown = await preview(page);
      const read = async (zip) => {
        const files = (await JSZip.loadAsync(zip)).files;
        return Object.fromEntries(await Promise.all(Object.values(files).map(async (f) => [f.name, await f.async("nodebuffer")])));
      };
      const sizeOf = (b) => `${b.readUInt32BE(16)}x${b.readUInt32BE(20)}`;
      await openPlatforms(page);
      const first = await read(await download(page, () => exportZip(page)));
      assert.deepEqual(Object.keys(first), networks.map((id) => `NiGute-${id}.png`));
      for (const b of Object.values(first)) assert.equal(sizeOf(b), "1080x1350");
      await status(page, /^4 pictures exported/);
      await page.click("text=Each platform's own dimensions");
      await page.locator("dialog[open]").getByLabel(/LinkedIn/).uncheck();
      const own = await read(await download(page, () => exportZip(page)));
      assert.deepEqual(Object.entries(own).map(([n, b]) => `${n} ${sizeOf(b)}`), [
        "NiGute-instagram.png 1080x1350", "NiGute-tiktok.png 1080x1920", "NiGute-x.png 1080x1350",
      ]);
      await page.click("dialog[open] [aria-label=Close]");
      assert.deepEqual(await draft(page), before);
      await same(page, shown, await preview(page), "draft");
      // Undo still steps back through what was typed, not through the exports.
      await page.click("[aria-label=Undo]");
      assert.equal((await draft(page)).signPlatform, "auto");
      for (const id of networks) {
        await sign(page, id);
        await same(page, await preview(page), asUrl(first[`NiGute-${id}.png`]), id);
      }
      await same(page, await preview(page), asUrl(own["NiGute-x.png"]), "x at its own size");
      await sign(page, "tiktok");
      await page.selectOption("[aria-label=Platform]", "tiktok");
      await page.getByLabel("Fit content within safe areas").check();
      await same(page, await preview(page), asUrl(own["NiGute-tiktok.png"]), "tiktok at its own size");
    }),
    t.test("platform ZIPs: nothing is exported when a picture is wrong", async () => {
      const page = await open({ "nigute-studio-kit": { handles: { x: "" }, links: {}, logo: "" } });
      let files = 0;
      page.on("download", () => files++);
      await openPlatforms(page);
      await exportZip(page);
      await status(page, /Nothing was exported.*\nX: no username is saved for X/);
      await page.click("dialog[open] [aria-label=Close]");
      await show(page, "logo");
      await page.fill("#body", "A long line of text. ".repeat(300));
      await openPlatforms(page);
      await exportZip(page);
      await status(page, /Instagram: the content is too tall/);
      await status(page, /LinkedIn: the signature needs a logo/);
      assert.equal(files, 0);
    }),
    t.test("a clipped icon stops the PNG, the batch and the platform ZIP", async () => {
      const page = await open();
      const clipped = structuredClone(post("discovery", {
        platform: "custom", width: 1080, height: 400, smartFit: false, signMode: "icon",
        title: "Hi", body: "", category: "", closing: "",
      }));
      clipped.decor.icon = "none";
      // Only the icon passes the edge; the small headline stays inside.
      clipped.styles.title = { ...clipped.styles.title, size: 24, before: 0, after: 0 };
      clipped.styles.handle.size = 150;
      clipped.iconStyle = { ...clipped.iconStyle, size: 225 };
      let files = 0;
      page.on("download", () => files++);
      await load(page, clipped);
      assert.match(await page.textContent(".warning"), /signature icon or logo does not fit in 1080 × 400 px/);
      assert(await page.locator("header button:has-text('Export PNG')").isDisabled());
      await openPlatforms(page);
      await exportZip(page);
      await status(page, /Nothing was exported[^]*Instagram: a signature icon or logo does not fit[^]*X: a signature icon/);
      await page.click("dialog[open] [aria-label=Close]");
      await page.click("header button:has-text('Batch')");
      await page.setInputFiles("dialog[open] input[type=file]", {
        name: "posts.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify([{ title: "Hi" }])),
      });
      await status(page, /Post 1: a signature icon or logo does not fit.*Nothing was exported/);
      assert.equal(files, 0);
    }),
    t.test("a TikTok canvas with safe fitting off exports like any other start", async () => {
      const page = await open(),
        made = [];
      for (const start of [{}, { platform: "tiktok", height: 1920, fitSafe: false }]) {
        await load(page, post("discovery", { signMode: "icon-username", ...start }));
        const before = await draft(page);
        await openPlatforms(page);
        await page.click("text=Each platform's own dimensions");
        const zip = await JSZip.loadAsync(await download(page, () => exportZip(page)));
        made.push(asUrl(await zip.file("NiGute-tiktok.png").async("nodebuffer")));
        await page.click("dialog[open] [aria-label=Close]");
        assert.deepEqual(await draft(page), before);
      }
      await same(page, made[0], made[1], "both starts");
    }),
    t.test("batch: marks alone, null statistics and hidden labels", async () => {
      const page = await open(),
        choose = (posts) =>
          page.setInputFiles("dialog[open] input[type=file]", {
            name: "posts.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(posts)),
          });
      let files = 0;
      page.on("download", () => files++);
      const openBatch = async (id, patch) => {
        await load(page, post(id, patch));
        await page.click("header button:has-text('Batch')");
      };
      await openBatch("notebook");
      await choose([{ items: ["Fine"] }, { items: ["*"] }]);
      await status(page, /Nothing was exported[^]*Post 2: items, number 1 has only formatting marks/);
      await openBatch("numbers", { signPlatform: "x", signMode: "icon-username" });
      await choose([{ title: "Fine", statistics: null }]);
      await status(page, /Post 1: statistics must be a list/);
      assert.equal(files, 0);
      const stat = { value: 1, label: "a" };
      const zip = await download(page, () => choose([{ statistics: [stat], before: "Then", after: "Now" }]));
      await status(page, /does not show before, after\. Before and after labels need/);
      // A batch picture carries the same icon signature as the preview.
      const made = asUrl(await (await JSZip.loadAsync(zip)).file("NiGute-01.png").async("nodebuffer"));
      await load(page, { ...post("numbers", { signPlatform: "x", signMode: "icon-username" }), title: "", category: "", closing: "", source: "", body: "", statistics: [{ prefix: "", value: "1", suffix: "", label: "a", detail: "" }] });
      await same(page, await preview(page), made, "batch");
    }),
  ]);
  assert.deepEqual(errors, []);
});
