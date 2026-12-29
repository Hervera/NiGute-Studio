// Drives the built NiGute.html in an installed Google Chrome, offline.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright-core";
import JSZip from "jszip/dist/jszip.min.js";

const url = new URL("NiGute.html", import.meta.url).href;
const browser = await chromium.launch({ channel: "chrome" });
const errors = [];
async function open(storage = {}) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    offline: true,
  });
  context.setDefaultTimeout(5000);
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("dialog", (d) => d.accept());
  page.on("request", (r) => {
    if (/^https?:/.test(r.url())) errors.push("network: " + r.url());
  });
  await page.goto(url);
  if (Object.keys(storage).length) {
    await page.evaluate((s) => {
      localStorage.clear();
      for (const k in s) localStorage.setItem(k, JSON.stringify(s[k]));
    }, storage);
    await page.reload();
  }
  await ready(page);
  return page;
}
const ready = (page) => page.waitForSelector(".stage small:has-text('1080 ×')");
const info = (page) => page.textContent(".stage small");
const draft = (page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem("nigute-studio-v2")));
const preview = (page) =>
  page.evaluate(() => document.querySelector("canvas").toDataURL());
// Chrome can take seconds to encode its first PNG on a busy machine.
const download = async (page, act) => {
  const [d] = await Promise.all([page.waitForEvent("download", { timeout: 20000 }), act()]);
  return readFile(await d.path());
};
/** Compares decoded pixels, returning how many channel values differ. */
const difference = (page, a, b) =>
  page.evaluate(
    async (sources) => {
      const [x, y] = await Promise.all(
        sources.map(async (src) => {
          const i = new Image();
          i.src = src;
          await i.decode();
          const c = new OffscreenCanvas(i.width, i.height).getContext("2d");
          c.drawImage(i, 0, 0);
          return c.getImageData(0, 0, i.width, i.height).data;
        }),
      );
      if (x.length !== y.length) return Infinity;
      let n = 0;
      for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) n++;
      return n;
    },
    [a, b],
  );
const asUrl = (buffer) => "data:image/png;base64," + buffer.toString("base64");
const tab = (page, name) => page.click(`nav button:has-text("${name}")`);
const group = (page, name) =>
  page.locator("details", {
    has: page.locator("summary", { hasText: new RegExp(`^${name}$`) }),
  });

const page = await open();

// Every bundled face loads from the file itself and is really used.
const faces = await page.evaluate(async () => {
  const all = [...document.fonts];
  await Promise.all(all.map((f) => f.load()));
  const c = document.createElement("canvas").getContext("2d");
  const width = (f) => ((c.font = f), c.measureText("Hamburgefonstiv 2027").width);
  const same = [];
  for (const f of all)
    if (
      width(`${f.style} ${f.weight} 50px "${f.family.replace(/["']/g, "")}", monospace`) ===
      width(`${f.style} ${f.weight} 50px monospace`)
    )
      same.push(f.family + f.weight + f.style);
  return { count: all.filter((f) => f.status === "loaded").length, same };
});
assert.deepEqual(faces, { count: 112, same: [] });

// The original example: chosen sizes kept, one line per question.
assert.equal(await info(page), "1080 × 1350 px");
const shown = await preview(page);
const png = await download(page, () => page.click("text=Export PNG"));
assert.equal(png.readUInt32BE(16), 1080);
assert.equal(png.readUInt32BE(20), 1350);
assert.equal(await difference(page, shown, asUrl(png)), 0);
await page.reload();
await ready(page);
assert.equal(await difference(page, shown, await preview(page)), 0);

// Batch output matches the preview too.
const post = await draft(page);
const items = [
  { title: post.title, body: post.body, closing: post.closing },
  { body: "Only a body" },
];
await page.click("header button:has-text('Batch')");
const zipFile = await download(page, () =>
  page.setInputFiles("input[type=file]", {
    name: "posts.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(items)),
  }),
);
const zip = await JSZip.loadAsync(zipFile);
assert.deepEqual(Object.keys(zip.files), ["NiGute-01.png", "NiGute-02.png"]);
const first = await zip.file("NiGute-01.png").async("nodebuffer");
assert.equal(await difference(page, shown, asUrl(first)), 0);
await page.click("dialog [aria-label=Close]");

// Formats and themes.
for (const height of ["1080", "1920", "1350"]) {
  await page.selectOption("[aria-label=Format]", height);
  assert.equal(await info(page), `1080 × ${height} px`);
}
for (const name of ["Lagoon", "Blush", "Midnight", "Paper"]) {
  const before = await preview(page);
  await page.click(`footer button:has-text("${name}")`);
  assert.notEqual(await preview(page), before);
}
assert.equal(await difference(page, shown, await preview(page)), 0);

// Independent controls update the preview at once; undo, redo and reset.
await tab(page, "Style");
const body = group(page, "Body");
await body.locator("summary").click();
await body.getByLabel("Font size (px)", { exact: true }).fill("44");
let now = await draft(page);
assert.equal(now.styles.body.size, 44);
assert.equal(now.styles.title.size, 88);
assert.notEqual(await preview(page), shown);
await page.keyboard.press("ControlOrMeta+z");
assert.equal(await difference(page, shown, await preview(page)), 0);
await page.click("[aria-label=Redo]");
assert.equal((await draft(page)).styles.body.size, 44);
await body.getByLabel("Text colour HEX").fill("#AA0000");
assert.equal((await draft(page)).styles.body.color, "#AA0000");
await body.getByLabel("Font family").selectOption("Playfair Display");
await ready(page);
now = await draft(page);
assert.equal(now.styles.title.font, "Playfair Display");
assert.equal(now.styles.handle.font, "DM Sans");
await page.getByLabel("Link font families").uncheck();
await body.getByLabel("Font family").selectOption("Inter");
now = await draft(page);
assert.equal(now.styles.body.font + now.styles.title.font, "InterPlayfair Display");
await body.locator("button:has-text('Reset body')").click();
assert.deepEqual((await draft(page)).styles.body, post.styles.body);

// Custom templates: save, duplicate, survive a reload, reset, delete.
await group(page, "Templates").locator("summary").click();
await page.getByLabel("New template name").fill("Mine");
await page.keyboard.press("Enter");
await page.click("button:has-text('Duplicate')");
await page.reload();
await ready(page);
await tab(page, "Style");
const templates = group(page, "Templates");
await templates.locator("summary").click();
assert.deepEqual(
  await templates.locator("optgroup[label='My templates'] option").allTextContents(),
  ["Mine", "Mine copy"],
);
await templates.locator("button:has-text('Delete')").click();
assert.equal(await templates.locator("option").count(), 5);
await templates.locator("select").selectOption("paper");
await ready(page);
assert.equal(await difference(page, shown, await preview(page)), 0);
await page.selectOption("[aria-label=Format]", "1080");
await page.locator("details summary", { hasText: "Spacing" }).click();
await page.getByLabel("Horizontal padding (px)", { exact: true }).fill("200");
await page.click("text=Reset style to template defaults");
now = await draft(page);
assert.equal(now.padX, 88);
assert.equal(now.height, 1080);

// Smart-fit and overflow in real type.
await page.selectOption("[aria-label=Format]", "1350");
await tab(page, "Content");
await page.fill("#body", "What should I finally start doing now?");
assert.match(await info(page), /Smart-fit/);
await tab(page, "Style");
await page.getByLabel("Smart-fit text").uncheck();
assert.equal(await info(page), "1080 × 1350 px");
await tab(page, "Content");
await page.fill("#body", "Line\n".repeat(20));
assert.match(await page.textContent(".warning"), /cut off/);
assert(await page.locator("button:has-text('Export PNG')").isDisabled());

// Existing formatting buttons.
await page.fill("#body", "Stop now");
await page.evaluate(() => document.querySelector("#body").setSelectionRange(0, 4));
await page.click("button:has-text('Emphasis')");
assert.equal(await page.inputValue("#body"), "*Stop* now");

// A version 1 draft opens with its text and is left untouched.
const v1 = {
  title: "Old title", body: "Old *body*", closing: "", handle: "@me",
  theme: 1, height: 1080, size: 60, font: "Georgia", center: true,
  grain: true, marker: true,
};
const migrated = await open({ "nigute-studio-v1": v1 });
now = await draft(migrated);
assert.equal(now.title + now.body + now.template, "Old titleOld *body*lagoon");
assert.equal(now.height, 1080);
assert.equal(now.styles.body.align, "center");
assert.deepEqual(
  await migrated.evaluate(() => JSON.parse(localStorage.getItem("nigute-studio-v1"))),
  v1,
);

assert.deepEqual(errors, []);
await browser.close();
console.log("Passed browser tests: fonts, export, batch, controls, templates, smart-fit, overflow, migration");
