// The offline file, the production build and the development server side by side:
// equal PNG exports, and studio data moved from one to another. Build both first.
import assert from "node:assert/strict";
import test, { after } from "node:test";
import { packData } from "../src/lib/studio-data.ts";
import { defaultKit } from "../src/model/kit.ts";
import { designOf, initial } from "../src/model/post.ts";
import { platforms } from "../src/model/platforms.ts";
import { templates } from "../src/model/templates.ts";
import { asUrl, browser, difference, download, draft, errors, open, preview, ready } from "./test-page.mjs";

after(() => browser.close());
const exported = (page) => download(page, () => page.click("header >> text=Export PNG"));
const stored = (page) =>
  page.evaluate(() =>
    Object.fromEntries(["v2", "templates", "favourites", "kit"].map((k) => [k, JSON.parse(localStorage.getItem("nigute-studio-" + k))])),
  );
const choose = (page, text) =>
  page.setInputFiles("dialog[open] input[type=file]", {
    name: "data.json", mimeType: "application/json", buffer: Buffer.from(text),
  });
const openData = (page) => page.click("header button:has-text('Data')");
const said = (page, want) => page.locator("dialog[open] [role=status]", { hasText: want }).waitFor();

test("builds", { concurrency: true }, async (t) => {
  await Promise.all([
    ...[0, 1].map((half) => t.test(`templates and formats export the same picture from all three, part ${half + 1}`, async () => {
      const pages = await Promise.all(["offline", "preview", "dev"].map((from) => open({}, from)));
      const formats = platforms.filter((f) => f.id !== "custom");
      for (const [i, t] of templates.entries()) {
        if (i % 2 !== half) continue;
        const { id, width, height } = formats[i % formats.length],
          post = { ...initial, ...t.example, ...t.design, template: t.id, platform: id, width, height, signMode: "icon-username", signPlatform: "auto" };
        const pictures = await Promise.all(
          pages.map(async (page) => {
            await page.evaluate((v) => localStorage.setItem("nigute-studio-v2", JSON.stringify(v)), post);
            await page.reload();
            await page.waitForSelector(`.stage small:has-text('${width} × ${height}')`);
            return asUrl(await exported(page));
          }),
        );
        for (const other of pictures.slice(1)) assert.equal(await difference(pages[0], pictures[0], other), 0, t.name);
      }
    })),
    t.test("studio data moves from the offline file to the web application", async () => {
      const from = await open({}, "offline");
      const logo = await from.evaluate(() => {
        const c = document.createElement("canvas");
        c.width = c.height = 40;
        const x = c.getContext("2d");
        x.fillStyle = "#c03";
        x.fillRect(5, 5, 30, 20);
        return c.toDataURL("image/png");
      });
      const post = { ...initial, title: "Moved draft", signMode: "logo-username", signPlatform: "x" },
        mine = { id: "own-1", name: "My look", design: { ...designOf(initial), background: "#ffeecc" } };
      await from.evaluate((s) => {
        for (const k in s) localStorage.setItem("nigute-studio-" + k, JSON.stringify(s[k]));
      }, { v2: post, templates: [mine], favourites: ["own-1", "minimal"], kit: { ...defaultKit, name: "Ann", handles: { ...defaultKit.handles, x: "@ann" }, logo } });
      await from.reload();
      await ready(from);
      const before = await stored(from),
        picture = await preview(from);
      await openData(from);
      const file = (await download(from, () => from.click("text=Export Studio Data"))).toString();
      assert.deepEqual(await stored(from), before);

      for (const target of ["preview", "dev"]) {
        const to = await open({}, target);
        const old = await stored(to),
          shown = await preview(to);
        await openData(to);
        await choose(to, file);
        // Shown first; nothing is replaced until that is confirmed.
        await to.locator(".replace", { hasText: "Moved draft" }).waitFor();
        assert.match(await to.textContent(".replace"), /1 custom template.*2 favourites.*Ann.*uploaded/);
        assert.deepEqual(await stored(to), old);
        await to.click("dialog[open] >> text=Cancel");
        assert.deepEqual(await stored(to), old);
        await choose(to, file);
        await to.click("text=Replace my data");
        await said(to, "Studio data imported.");
        await to.click("dialog[open] [aria-label=Close]");
        await ready(to);
        assert.deepEqual(await stored(to), before);
        assert.equal(await difference(to, picture, await preview(to)), 0);
        await to.reload();
        await ready(to);
        assert.deepEqual(await stored(to), before);
        assert.equal(await difference(to, picture, asUrl(await exported(to))), 0);
        await to.click("footer .all");
        await to.locator(".card", { hasText: "My look" }).waitFor();
        await to.keyboard.press("Escape");
        // Undo brings the earlier draft back.
        await openData(to);
        await choose(to, packData({ draft: initial, templates: [], favourites: [], kit: defaultKit }));
        await to.click("text=Replace my data");
        await said(to, "Studio data imported.");
        await to.click("dialog[open] [aria-label=Close]");
        assert.equal(await difference(to, shown, await preview(to)), 0);
        await to.click("[aria-label=Undo]");
        assert.equal((await draft(to)).title, "Moved draft");
      }
    }),
    t.test("a slow stylesheet is waited for, and a missing one never exports another font", async () => {
      const right = await preview(await open({}, "offline")),
        page = await open({}, "preview");
      let fail = false;
      await page.route(/\.css/, async (route) => {
        await new Promise((r) => setTimeout(r, 1000));
        await (fail ? route.abort() : route.continue());
      });
      await page.reload();
      await ready(page);
      assert.equal(await difference(page, right, await preview(page)), 0);
      fail = true;
      await page.reload();
      await page.locator(".warning", { hasText: "A font could not be loaded." }).waitFor({ timeout: 20000 });
      assert(await page.locator("header button", { hasText: "Export PNG" }).isDisabled());
    }),
    t.test("a bad file or full storage changes nothing", async () => {
      const page = await open({}, "preview"),
        before = await stored(page),
        good = packData({ draft: { ...initial, title: "New" }, templates: [], favourites: [], kit: defaultKit }),
        file = (change) => {
          const f = JSON.parse(good);
          change(f.data);
          return JSON.stringify(f);
        };
      await openData(page);
      for (const [text, message] of [
        ["nonsense", "not valid JSON"],
        ['[{"body":"x"}]', "not a NiGute Studio data file"],
        [file((d) => (d.draft.padX = "wide")), "draft.padX"],
        [file((d) => (d.kit.logo = "data:image/png;base64,AAAA")), "logo in this file cannot be read"],
      ]) {
        await choose(page, text);
        await said(page, message);
        assert.equal(await page.locator("text=Replace my data").count(), 0);
        assert.deepEqual(await stored(page), before);
      }
      await page.evaluate(() => {
        const set = Storage.prototype.setItem;
        let n = 0;
        Storage.prototype.setItem = function (k, v) {
          if (++n === 3) throw new DOMException("full", "QuotaExceededError");
          set.call(this, k, v);
        };
      });
      await choose(page, good);
      await page.click("text=Replace my data");
      await said(page, "could not store the data");
      assert.deepEqual(await stored(page), before);
    }),
  ]);
  // The stylesheet blocked above is the only thing a browser may complain about.
  assert.deepEqual(errors.filter((e) => !/ERR_FAILED|\.css|Blocked by|stylesheet/i.test(e)), []);
});
