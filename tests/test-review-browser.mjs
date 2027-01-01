// Review regressions in the built file: brand settings, batch messages, colour
// correction, safe areas and the phone preview.
import assert from "node:assert/strict";
import test, { after } from "node:test";
import { platforms } from "../src/model/platforms.ts";
import { templates } from "../src/model/templates.ts";
import { asUrl, browser, difference, download, draft, errors, group, open, preview, ready, tab } from "./test-page.mjs";

after(() => browser.close());
const parallel = { concurrency: true };
async function use(page, name) {
  await page.click("footer .all");
  await page.locator(".card", { has: page.locator(`b:text-is("${name}")`) }).click();
  await page.click("text=Use with example text");
  await ready(page);
}
const exported = (page) => download(page, () => page.click("header >> text=Export PNG"));
const pick = (page, id) => page.selectOption("[aria-label=Platform]", id);
const choose = (page, posts) =>
  page.setInputFiles("dialog[open] input[type=file]", {
    name: "posts.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(posts)),
  });
const said = (page, want) =>
  page.waitForFunction((w) => new RegExp(w).test(document.querySelector("dialog[open] [role=status]").textContent), want.source);

const long = {
    name: "A much longer display name than anyone would sensibly choose for themselves",
    handles: { instagram: "@averylongusername.that.goes.on.and.on.until.it.cannot.fit.any.more" },
  },
  empty = { name: "", handles: { instagram: "" } };
test("review", parallel, async (t) => {
  await Promise.all([
    t.test("author header survives empty names, also after a reload", async () => {
      const page = await open();
      await use(page, "Minimal");
      await tab(page, "Style");
      await group(page, "Decoration").locator("summary").click();
      await group(page, "Decoration").getByLabel("Author header").check();
      const brand = group(page, "Brand and signatures");
      await brand.locator("summary").click();
      const full = await preview(page);
      for (const fields of [["Display name"], ["Display name", "Instagram"], ["Instagram"]]) {
        for (const label of ["Display name", "Instagram"])
          await brand.getByLabel(label, { exact: true }).fill(fields.includes(label) ? "  " : "Name");
        for (const field of fields) await brand.getByLabel(field, { exact: true }).fill("");
        assert.notEqual(await preview(page), full);
      }
      for (const label of ["Display name", "Instagram"]) await brand.getByLabel(label, { exact: true }).fill("");
      const shown = await preview(page);
      await page.reload();
      await ready(page);
      assert.equal(await difference(page, shown, await preview(page)), 0);
      assert.equal(await difference(page, shown, asUrl(await exported(page))), 0);
    }),
    t.test("batch reports the post and field, and exports nothing", async () => {
      const page = await open();
      await use(page, "Numbers");
      await tab(page, "Content");
      await page.getByLabel("Arrangement").selectOption("compare");
      await page.click("header button:has-text('Batch')");
      const stat = { value: 1, label: "a" };
      let files = 0;
      page.on("download", () => files++);
      await choose(page, [{ statistics: [stat, stat] }, { statistics: [stat, stat, stat] }, { statistics: [stat, 5] }, { statistics: [stat], items: Array(13).fill("x") }]);
      await said(page, /Nothing was exported/);
      const text = await page.textContent("dialog[open] [role=status]");
      assert.match(text, /Post 2: statistics has 3 entries.*at most 2/);
      assert.match(text, /Post 3: statistics, number 2/);
      assert.match(text, /Post 4: items has 13 entries.*at most 12/);
      assert.equal(files, 0);
      // The sample is accepted as it is.
      const sample = JSON.parse(await download(page, () => page.click("text=Download sample JSON")));
      assert.equal(sample[0].statistics.length, 2);
      await download(page, () => choose(page, sample));
      await said(page, /^1 posts exported\.$/);
      await download(page, () => choose(page, [{ ...sample[0], intro: "Hidden" }]));
      await said(page, /Post 1: this template does not show intro/);
    }),
    t.test("coloured words: warned, kept, and corrected only on request", async () => {
      const page = await open();
      await use(page, "Minimal");
      await page.fill("#body", "Some [lime:faint words] here");
      assert.match(await page.textContent(".warning"), /lime/);
      assert.equal((await draft(page)).body, "Some [lime:faint words] here");
      const weak = await preview(page);
      await page.click("text=Use readable word colours");
      assert.equal((await draft(page)).body, "Some [teal:faint words] here");
      assert.equal(await page.locator(".warning").count(), 0);
      await page.click("[aria-label=Undo]");
      assert.equal(await difference(page, weak, await preview(page)), 0);
    }),
    t.test("safe areas: a size that leaves no room is refused and explained", async () => {
      const page = await open();
      await use(page, "Discovery");
      await pick(page, "tiktok");
      await page.getByLabel("Show safe areas").check();
      await page.getByLabel("Fit content within safe areas").check();
      await page.click("text=Adjust safe areas");
      await page.getByLabel("Top navigation (px)", { exact: true }).fill("700");
      const caption = page.getByLabel("Caption (px)", { exact: true });
      const before = await preview(page);
      await caption.fill("690");
      assert.match(await page.textContent(".number [role=alert]"), /at most \d+ px/);
      assert.equal(await difference(page, before, await preview(page)), 0);
      await caption.blur();
      assert(+(await caption.inputValue()) < 690);
      assert.equal(await page.locator(".warning").count(), 0);
      // Impossible sizes saved earlier are reported, and can be reset.
      await page.evaluate(() => {
        const kit = JSON.parse(localStorage.getItem("nigute-studio-kit"));
        kit.zones.tiktok = { navigation: 700, caption: 700, username: 700 };
        localStorage.setItem("nigute-studio-kit", JSON.stringify(kit));
      });
      await page.reload();
      await ready(page);
      assert.match(await page.textContent(".stage .warning"), /safe areas and padding.*not fitted/);
      await page.getByLabel("Show safe areas").check();
      await page.click("text=Adjust safe areas");
      await page.click("text=Reset safe areas");
      assert.equal(await page.locator(".warning").count(), 0);
    }),
    t.test("phone preview changes only the size on screen", async () => {
      const page = await open();
      const width = () => page.evaluate(() => document.querySelector(".frame canvas").getBoundingClientRect().width);
      for (const id of platforms.map((p) => p.id).filter((id) => id !== "custom")) {
        await pick(page, id);
        const shown = await preview(page),
          saved = await draft(page);
        await page.getByLabel("Phone-size preview").check();
        assert.equal(await width(), 390, id);
        assert.equal(await difference(page, shown, await preview(page)), 0, id);
        assert.deepEqual(await draft(page), saved);
        assert.match(await page.textContent(".stage"), /smallest text \d+ px/);
        if (id === "tiktok") {
          await page.getByLabel("Show safe areas").check();
          const [a, b] = await page.evaluate(() =>
            [".guides", ".frame canvas"].map((s) => JSON.stringify(document.querySelector(s).getBoundingClientRect())),
          );
          assert.equal(a, b);
          const png = await exported(page);
          assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1080, 1920]);
          assert.equal(await difference(page, shown, asUrl(png)), 0);
        }
        await page.getByLabel("Phone-size preview").uncheck();
      }
    }),
    ...[long, empty].flatMap((brand, i) =>
      [templates.slice(0, 5), templates.slice(5)].map((list) =>
        t.test(`${i ? "empty" : "long"} names match their export: ${list.map((x) => x.name).join(", ")}`, async () => {
          const page = await open({ "nigute-studio-kit": brand });
          for (const { name } of list) {
            await use(page, name);
            if (name === "Notebook") await page.getByLabel("Page number (optional)").fill("12");
            assert.equal(await difference(page, await preview(page), asUrl(await exported(page))), 0, name);
            assert.doesNotMatch(await page.textContent(".stage"), /cut off/, name);
          }
        }),
      ),
    ),
  ]);
  assert.deepEqual(errors, []);
});
