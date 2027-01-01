// The gallery, platforms, lists and new designs in a real browser, offline.
import assert from "node:assert/strict";
import { defaultKit } from "../src/model/kit.ts";
import JSZip from "jszip/dist/jszip.min.js";
import { platforms } from "../src/model/platforms.ts";
import { templates } from "../src/model/templates.ts";
import { asUrl, browser, difference, download, draft, errors, group, info, open, preview, ready, tab } from "./test-page.mjs";

const size = (png) => [png.readUInt32BE(16), png.readUInt32BE(20)];
const card = (page, name) => page.locator(".card", { has: page.locator(`b:text-is("${name}")`) });
const browse = (page) => page.click("footer .all");
async function use(page, name, example = false) {
  await browse(page);
  await card(page, name).click();
  await page.click(example ? "text=Use with example text" : "text=Apply to my content");
  await ready(page);
}
const exported = (page) => download(page, () => page.click("header >> text=Export PNG"));

/** Preview, PNG, a reload and the batch agree for every template. */
async function checkOutput(list) {
  const page = await open();
  for (const t of list) {
    await use(page, t.name, true);
    const shown = await preview(page),
      png = await exported(page);
    assert.deepEqual(size(png), [1080, 1350]);
    assert.equal(await difference(page, shown, asUrl(png)), 0, t.name);
    const { title, intro, body, closing, category, items, statistics } = await draft(page);
    await page.click("header button:has-text('Batch')");
    const zip = await JSZip.loadAsync(
      await download(page, () =>
        page.setInputFiles("dialog[open] input[type=file]", {
          name: "posts.json",
          mimeType: "application/json",
          buffer: Buffer.from(JSON.stringify([{ title, intro, body, closing, category, items, statistics }])),
        }),
      ),
    );
    await page.click("dialog[open] [aria-label=Close]");
    const first = await zip.file("NiGute-01.png").async("nodebuffer");
    assert.equal(await difference(page, shown, asUrl(first)), 0, `${t.name} batch`);
    await page.reload();
    await ready(page);
    assert.equal(await difference(page, shown, await preview(page)), 0, `${t.name} reload`);
  }
}

async function checkGallery() {
  const page = await open();
  const before = await draft(page),
    paper = await preview(page);
  await browse(page);
  await page.waitForFunction(() => document.querySelectorAll(".cards canvas[data-ready]").length === 10);
  const names = () => page.locator(".card b").allTextContents();
  // Each preview is a different picture.
  const pictures = await page.evaluate(() => [...document.querySelectorAll(".cards canvas")].map((c) => c.toDataURL()));
  assert.equal(new Set(pictures).size, 10);
  await page.click(".chips >> text=Lists");
  assert.deepEqual(await names(), ["Notebook"]);
  await page.click(".chips >> text=Favourites");
  assert.deepEqual(await names(), []);
  await page.click(".chips >> text=All");
  await page.getByLabel("Search templates").fill("magazine");
  assert.deepEqual(await names(), ["Editorial"]);
  await page.getByLabel("Search templates").fill("");
  await page.getByLabel("Favourite Numbers").click();
  await page.click(".chips >> text=Favourites");
  assert.deepEqual(await names(), ["Numbers"]);
  // Looking around changes nothing.
  await card(page, "Numbers").click();
  await page.click(".detail >> text=My content");
  await page.keyboard.press("Escape");
  assert.deepEqual(await draft(page), before);

  // Applying keeps the text; undo and redo cross the change.
  await use(page, "Notebook");
  let now = await draft(page);
  assert.equal(now.kind + now.title + now.body, "notebook" + before.title + before.body);
  assert.match(await page.textContent("[role=note]"), /introduction/);
  const notebook = await preview(page);
  await page.click("[aria-label=Undo]");
  await ready(page);
  assert.equal(await difference(page, paper, await preview(page)), 0);
  await page.click("[aria-label=Redo]");
  await ready(page);
  assert.equal(await difference(page, notebook, await preview(page)), 0);
  await use(page, "Paper");
  assert.deepEqual(await draft(page), before);
  assert.equal(await difference(page, paper, await preview(page)), 0);

  // Custom templates: duplicate, rename, apply, survive a reload, delete.
  await browse(page);
  await card(page, "Discovery").click();
  await page.click(".detail >> text=Duplicate");
  await page.click(".detail >> text=Rename");
  await page.getByLabel("Template name", { exact: true }).fill("My facts");
  await page.keyboard.press("Enter");
  await page.click("text=Apply to my content");
  await ready(page);
  const facts = await preview(page);
  await page.reload();
  await ready(page);
  assert.equal(await difference(page, facts, await preview(page)), 0);
  await browse(page);
  assert.equal(await page.getByLabel("Favourite Numbers").getAttribute("aria-pressed"), "true");
  await page.click(".chips >> text=My templates");
  assert.deepEqual(await names(), ["My facts"]);
  await page.click(".detail >> text=Delete");
  await page.click(".chips >> text=All");
  assert.equal((await names()).length, 10);
  await page.keyboard.press("Escape");
  now = await draft(page);
  assert.equal(now.template + now.kind, "discoverydiscovery");
  assert.equal(await difference(page, facts, await preview(page)), 0);

  // Reset returns to the original design and keeps the text.
  await tab(page, "Style");
  await group(page, "Decoration").locator("summary").click();
  await group(page, "Decoration").getByLabel("Filled category label").uncheck();
  await browse(page);
  await page.click(".detail >> text=Reset to defaults");
  await page.keyboard.press("Escape");
  await ready(page);
  assert.equal(await difference(page, facts, await preview(page)), 0);
}

async function checkPlatforms() {
  const page = await open();
  await use(page, "Discovery", true);
  const pick = (id) => page.selectOption("[aria-label=Platform]", id);
  for (const p of platforms.filter((p) => p.id !== "custom")) {
    await pick(p.id);
    assert.match(await info(page), new RegExp(`^${p.width} × ${p.height} px`));
    assert.deepEqual(
      await page.evaluate(() => {
        const c = document.querySelector(".frame canvas");
        return [c.width, c.height];
      }),
      [p.width, p.height],
    );
  }
  assert.equal(await page.getByLabel("Show safe areas").count(), 0);
  // Guides sit above the canvas and never reach the picture.
  await pick("tiktok");
  const clean = await preview(page);
  await page.getByLabel("Show safe areas").check();
  assert.equal(await page.locator(".guides span").count(), 4);
  assert.equal(await difference(page, clean, await preview(page)), 0);
  const png = await exported(page);
  assert.deepEqual(size(png), [1080, 1920]);
  assert.equal(await difference(page, clean, asUrl(png)), 0);
  const [guide, canvas] = await page.evaluate(() =>
    [".guides", ".frame canvas"].map((s) => JSON.stringify(document.querySelector(s).getBoundingClientRect())),
  );
  assert.equal(guide, canvas);
  // Fitting clears every covered area of anything but background.
  await page.getByLabel("Fit content within safe areas").check();
  const inked = await page.evaluate(() => {
    // A copy, because reading the canvas itself moves it off the GPU and
    // changes the edges of everything drawn on it afterwards.
    const c = new OffscreenCanvas(1080, 1920).getContext("2d");
    c.drawImage(document.querySelector(".frame canvas"), 0, 0);
    const dirty = (...box) => {
      const d = c.getImageData(...box).data;
      for (let i = 0; i < d.length; i += 4) if (d[i] !== d[0] || d[i + 1] !== d[1]) return true;
      return false;
    };
    return [dirty(0, 0, 1080, 160), dirty(940, 0, 140, 1920), dirty(0, 1520, 1080, 400)];
  });
  assert.deepEqual(inked, [false, false, false]);
  const fitted = await preview(page);
  await page.click("text=Adjust safe areas");
  await page.getByLabel("Caption (px)", { exact: true }).fill("400");
  assert.notEqual(await preview(page), fitted);
  await page.click("text=Reset safe areas");
  assert.equal(await difference(page, fitted, await preview(page)), 0);

  // A custom size scales the design and exports exactly.
  await pick("custom");
  await page.getByLabel("Width (px)", { exact: true }).fill("1600");
  await page.getByLabel("Height (px)", { exact: true }).fill("900");
  assert.match(await info(page), /^1600 × 900 px/);
  const wide = await exported(page);
  assert.deepEqual(size(wide), [1600, 900]);
  assert.equal(await difference(page, await preview(page), asUrl(wide)), 0);
}

async function checkSignatures() {
  const page = await open();
  await use(page, "Minimal", true);
  const instagram = await preview(page);
  await page.selectOption("[aria-label=Platform]", "linkedin-portrait");
  assert.equal(await page.getByLabel("Username", { exact: true }).inputValue(), "@nigute-guides");
  assert.notEqual(await preview(page), instagram);
  await page.selectOption("[aria-label=Platform]", "facebook-portrait");
  assert.equal(await page.getByLabel("Username", { exact: true }).inputValue(), "nigute.com");
  await page.selectOption("[aria-label=Platform]", "instagram-portrait");
  assert.equal(await difference(page, instagram, await preview(page)), 0);
  // A saved signature is used by every post and survives a reload.
  await tab(page, "Style");
  const brand = group(page, "Brand and signatures");
  await brand.locator("summary").click();
  await brand.getByLabel("Instagram", { exact: true }).fill("@changed");
  await page.reload();
  await ready(page);
  assert.equal(await page.getByLabel("Username", { exact: true }).inputValue(), "@changed");
  // Logo: the NiGute icon until it is removed or replaced, also after a reload.
  const plain = await preview(page);
  await page.getByLabel("Show", { exact: true }).selectOption("logo");
  await ready(page);
  const included = await preview(page);
  assert.notEqual(included, plain);
  await tab(page, "Style");
  await brand.locator("summary").click();
  await brand.getByText("Remove", { exact: true }).click();
  await page.reload();
  await ready(page);
  assert.match(await page.textContent("aside"), /logo was removed/);
  const bare = await preview(page);
  await tab(page, "Style");
  await brand.locator("summary").click();
  await brand.getByText("Use the NiGute logo").click();
  await ready(page);
  assert.equal(await difference(page, included, await preview(page)), 0);
  await brand.locator("input[type=file]").setInputFiles({
    name: "logo.svg",
    mimeType: "image/svg+xml",
    buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20"><rect width="40" height="20" fill="#f00"/></svg>'),
  });
  await page.waitForFunction(
    (old) => document.querySelector(".logo img").src !== old,
    defaultKit.logo,
  );
  await ready(page);
  const branded = await preview(page);
  assert.notEqual(branded, bare);
  assert.equal(await difference(page, branded, asUrl(await exported(page))), 0);
  await page.reload();
  await ready(page);
  assert.equal(await difference(page, branded, await preview(page)), 0);
}

async function checkEditing() {
  const page = await open();
  // Lists: add with a button, tick, move and remove.
  await use(page, "Notebook", true);
  const items = async () => (await draft(page)).items.map((i) => i.text);
  const [a, b, c, d] = await items();
  await page.getByLabel("Move item 1 down").click();
  assert.deepEqual(await items(), [b, a, c, d]);
  await page.getByLabel("Remove item 3").click();
  await page.click("text=Add item");
  await page.getByLabel("Item 4", { exact: true }).fill("Sleep");
  assert.deepEqual(await items(), [b, a, d, "Sleep"]);
  const ticked = await preview(page);
  await page.getByLabel("Item 1 ticked").uncheck();
  assert.notEqual(await preview(page), ticked);
  await page.getByLabel("List style").selectOption("number");
  assert.equal(await page.getByLabel("Item 1 ticked").count(), 0);
  // Every notebook control changes the picture.
  await tab(page, "Style");
  const paper = group(page, "Notebook page");
  await paper.locator("summary").click();
  for (const act of [
    () => paper.getByLabel("Rule spacing (px)", { exact: true }).fill("100"),
    () => paper.getByLabel("Rule colour HEX").fill("#AA0000"),
    () => paper.getByLabel("Rule opacity (%)", { exact: true }).fill("90"),
    () => paper.getByLabel("Margin line").uncheck(),
    () => paper.getByLabel("Handwriting style").selectOption("Patrick Hand"),
  ]) {
    const was = await preview(page);
    await act();
    await ready(page);
    assert.notEqual(await preview(page), was, String(act));
  }
  await tab(page, "Content");

  // Statistics: structured fields and all four arrangements.
  await use(page, "Numbers", true);
  await page.getByLabel("Statistic 1 value").fill("7");
  assert.equal((await draft(page)).statistics[0].value, "7");
  const seen = new Set();
  for (const layout of ["stack", "columns", "single", "compare"]) {
    await page.getByLabel("Arrangement").selectOption(layout);
    seen.add(await preview(page));
  }
  assert.equal(seen.size, 4);
  assert.equal((await draft(page)).statistics.length, 3);

  // Word colours: applied, replaced, then removed.
  await use(page, "Midnight Bold", true);
  await page.fill("#body", "Say yes today");
  await page.evaluate(() => document.querySelector("#body").setSelectionRange(4, 7));
  const press = async (name, want) => {
    await page.locator(".inks").last().locator(`[title$="${name}"]`).click();
    await page.waitForFunction((v) => document.querySelector("#body").value === v, want);
    // The selection is restored on the next frame.
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  };
  await press("lime", "Say [lime:yes] today");
  await press("teal", "Say [teal:yes] today");
  await press("teal", "Say yes today");
  await page.fill("#body", "word ".repeat(31));
  assert.match(await page.textContent("aside"), /31 words/);
}

const fresh = templates.slice(4);
await Promise.all([
  checkOutput(fresh.slice(0, 3)),
  checkOutput(fresh.slice(3)),
  checkGallery(),
  checkPlatforms(),
  checkSignatures(),
  checkEditing(),
]);
assert.deepEqual(errors, []);
await browser.close();
console.log("Passed template browser tests: output, gallery, platforms, safe areas, signatures, logo, lists, notebook, statistics, word colours");
