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
  for (const f of all) {
    const face = `${f.style} ${f.weight.split(" ").at(-1)} 50px`;
    if (
      width(`${face} "${f.family.replace(/["']/g, "")}", monospace`) ===
      width(`${face} monospace`)
    )
      same.push(f.family + f.weight + f.style);
  }
  return { count: all.filter((f) => f.status === "loaded").length, same };
});
assert.deepEqual(faces, { count: 138, same: [] });

// The original example: chosen sizes kept, one line per question.
assert.equal(await info(page), "1080 × 1350 px");
const shown = await preview(page);
const png = await download(page, () => page.click("text=Export PNG"));
assert.equal(png.readUInt32BE(16), 1080);
assert.equal(png.readUInt32BE(20), 1350);
assert.equal(await difference(page, shown, asUrl(png)), 0);
await checkApproved(page, shown);
await page.reload();
await ready(page);
assert.equal(await difference(page, shown, await preview(page)), 0);

// Batch output matches the preview too.
const post = await draft(page);
// These use pages of their own, so they run while the main flow continues.
const separate = Promise.all([
  checkDuplicate(),
  checkLongWords(),
  checkContrast(),
  checkOldDraft(),
  checkEmphasis(),
  checkOpticalSize(),
]);
const items = [
  { title: post.title, intro: post.intro, body: post.body, closing: post.closing },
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
await page.getByLabel("Link font families").check();
await body.getByLabel("Font family").selectOption("Playfair Display");
await ready(page);
now = await draft(page);
assert.equal(now.styles.title.font, "Playfair Display");
assert.equal(now.styles.handle.font, "DM Sans");
await page.getByLabel("Link font families").uncheck();
await body.getByLabel("Font family").selectOption("Inter");
await ready(page);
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
await page.fill("#body", "What should I finally start doing it?");
assert.match(await info(page), /Smart-fit/);
await tab(page, "Style");
await page.getByLabel("Smart-fit text").uncheck();
assert.equal(await info(page), "1080 × 1350 px");
await tab(page, "Content");
await page.fill("#body", "Line\n".repeat(20));
assert.match(await page.textContent(".warning"), /too tall.*cut off/);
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

async function checkDuplicate() {
  const page = await open();
  await tab(page, "Style");
  await group(page, "Templates").locator("summary").click();
  await group(page, "Paper").locator("summary").click();
  const templates = group(page, "Templates").locator("select");
  // Change the style without saving it, then duplicate, leave and come back.
  await page.getByLabel("Background colour HEX").fill("#E0F0FF");
  const edited = await preview(page);
  await page.click("button:has-text('Duplicate')");
  const copy = await templates.inputValue();
  assert.match(copy, /^custom-/);
  await templates.selectOption("midnight");
  assert.notEqual(await preview(page), edited);
  await templates.selectOption(copy);
  assert.equal((await draft(page)).background, "#E0F0FF");
  assert.equal(await difference(page, edited, await preview(page)), 0);
  // The template it came from is unchanged.
  await templates.selectOption("paper");
  assert.equal((await draft(page)).background, "#FCF3E6");
}
async function checkLongWords() {
  const page = await open();
  for (const text of [
    "https://example.com/" + "a-long-path/".repeat(9),
    "*" + "Emphasised".repeat(9) + "*",
    "#" + "Hashtag".repeat(5) + "*" + "Bold".repeat(5) + "*==" + "mark".repeat(6) + "==",
  ]) {
    await page.fill("#body", text);
    assert.equal(await page.locator(".warning").count(), 0);
    // No dark ink in the right-hand padding.
    const stray = await page.evaluate(() => {
      const c = document.querySelector("canvas").getContext("2d");
      const d = c.getImageData(1000, 0, 80, 1350).data;
      let n = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i] < 110 && d[i + 1] < 135) n++;
      return n;
    });
    assert.equal(stray, 0);
  }
  // Text that would be cut off can be exported neither alone nor in a batch.
  await page.fill("#body", "word\n".repeat(60));
  assert(await page.locator("button:has-text('Export PNG')").isDisabled());
  await page.click("header button:has-text('Batch')");
  await page.setInputFiles("input[type=file]", {
    name: "posts.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify([{ body: "word\n".repeat(60) }])),
  });
  await page.waitForSelector("dialog >> text=Shorten post 1");
}
async function checkContrast() {
  const page = await open();
  await page.click('footer button:has-text("Lagoon")');
  assert.equal(await page.locator(".warning").count(), 0);
  await tab(page, "Style");
  await group(page, "Highlighter").locator("summary").click();
  await page.getByLabel("Opacity (%)", { exact: true }).fill("15");
  assert.match(await page.textContent(".warning"), /hard to read/);
  assert(await page.locator("button:has-text('Export PNG')").isEnabled());
}
async function checkOldDraft() {
  // A version 2 draft from before introductions keeps its text and its look.
  const styles = structuredClone(post.styles);
  delete styles.intro;
  Object.assign(styles.body, { size: 58, weight: 400, letterSpacing: 0 });
  const old = { ...post, styles, body: post.intro + "\n\n" + post.body };
  old.background = "#FAF4E9";
  delete old.intro;
  delete old.offsetY;
  delete old.emphasisStyle;
  const page = await open({ "nigute-studio-v2": old });
  const now = await draft(page);
  assert.equal(now.intro, "");
  assert.equal(now.body, old.body);
  assert.equal(now.offsetY, 0);
  assert.equal(now.background, "#FAF4E9");
  assert.deepEqual(now.styles.body, styles.body);
  assert.equal(now.emphasisStyle.inherit, true);
}
/**
 * The approved design. Its highlighter was drawn for the older Lora headline,
 * 5.4px wider, so only the stroke's right-hand tip may differ.
 */
async function checkApproved(page, shown) {
  const approved = asUrl(await readFile(new URL("fixtures/approved-paper.png", import.meta.url)));
  const result = await page.evaluate(
    async (sources) => {
      const [x, y] = await Promise.all(
        sources.map(async (src) => {
          const i = new Image();
          i.src = src;
          await i.decode();
          const c = new OffscreenCanvas(1080, 1350).getContext("2d");
          c.drawImage(i, 0, 0);
          return c.getImageData(0, 0, 1080, 1350).data;
        }),
      );
      let tip = 0,
        elsewhere = 0;
      for (let i = 0; i < x.length; i += 4) {
        if (x[i] === y[i] && x[i + 1] === y[i + 1] && x[i + 2] === y[i + 2]) continue;
        const px = (i / 4) % 1080,
          py = Math.floor(i / 4 / 1080);
        if (px >= 800 && px < 935 && py >= 275 && py < 390) tip++;
        else elsewhere++;
      }
      return { tip, elsewhere };
    },
    [shown, approved],
  );
  assert.equal(result.elsewhere, 0, "differs from the approved image");
  assert(result.tip < 1500, `highlighter tip: ${result.tip} pixels`);
}
async function checkEmphasis() {
  const page = await open();
  const original = await preview(page);
  await tab(page, "Style");
  const em = group(page, "Emphasis"),
    headline = group(page, "Headline"),
    templates = group(page, "Templates");
  for (const g of [em, headline, templates]) await g.locator("summary").click();
  const weights = (g) => g.getByLabel("Font weight").locator("option").evaluateAll((o) => o.map((x) => +x.value));

  // Only real weights and styles are offered.
  assert.deepEqual(await weights(headline), [400, 500, 600, 700, 800, 900]);
  assert.equal(await headline.getByLabel("Italic").count(), 0);
  await headline.getByLabel("Font family").selectOption("Lora");
  await ready(page);
  assert.deepEqual(await weights(headline), [400, 500, 600, 700]);
  assert.equal(await headline.getByLabel("Italic").count(), 1);
  assert.equal((await draft(page)).styles.title.weight, 700);
  await headline.getByLabel("Font family").selectOption("Merriweather Display");
  await headline.getByLabel("Font weight").selectOption("900");
  await ready(page);
  assert.equal(await difference(page, original, await preview(page)), 0);

  // Every control changes emphasis alone.
  const before = await draft(page);
  await em.getByLabel("Font size (px)", { exact: true }).fill("66");
  await em.getByLabel("Letter spacing (px)", { exact: true }).fill("-1.8");
  let now = await draft(page);
  assert.equal(now.emphasisStyle.size, 66);
  assert.equal(now.emphasisStyle.letterSpacing, -1.8);
  assert.deepEqual(now.styles, before.styles);
  await em.getByLabel("Font weight").selectOption("900");
  await em.getByLabel("Italic").uncheck();
  await em.getByLabel("Text colour HEX").fill("#AA0000");
  await em.getByLabel("Font family").selectOption("Playfair Display");
  await ready(page);
  now = await draft(page);
  assert.deepEqual(now.emphasisStyle, {
    inherit: false, font: "Playfair Display", size: 66, weight: 700, italic: false, letterSpacing: -1.8,
  });
  assert.equal(now.emphasis, "#AA0000");
  assert.deepEqual(now.styles, before.styles);

  // Undo, redo, templates and a reload keep it exactly.
  const styled = await preview(page);
  await page.click("[aria-label=Undo]");
  await ready(page);
  assert.equal((await draft(page)).emphasisStyle.font, "Source Serif 4");
  await page.click("[aria-label=Redo]");
  await ready(page);
  assert.equal(await difference(page, styled, await preview(page)), 0);
  await page.click("button:has-text('Duplicate')");
  const select = templates.locator("select"),
    copy = await select.inputValue();
  await select.selectOption("paper");
  await ready(page);
  assert.equal(await difference(page, original, await preview(page)), 0);
  await page.reload();
  await ready(page);
  await tab(page, "Style");
  await templates.locator("summary").click();
  await select.selectOption(copy);
  await ready(page);
  assert.equal(await difference(page, styled, await preview(page)), 0);
  const png = await download(page, () => page.click("text=Export PNG"));
  assert.equal(await difference(page, styled, asUrl(png)), 0);
  await select.selectOption("paper");
  await ready(page);

  // Inheriting follows the body; reset restores the approved look.
  await em.locator("summary").click();
  await em.getByLabel("Inherit typography from body").check();
  await ready(page);
  assert.equal(await em.getByLabel("Font family").count(), 0);
  assert.notEqual(await preview(page), original);
  await em.locator("button:has-text('Reset emphasis')").click();
  await ready(page);
  assert.equal(await difference(page, original, await preview(page)), 0);
}
/** Merriweather Display draws at its automatic optical size; italics are real. */
async function checkOpticalSize() {
  const page = await open();
  const result = await page.evaluate(async () => {
    await Promise.all([...document.fonts].map((f) => f.load()));
    const c = document.createElement("canvas").getContext("2d");
    c.textRendering = "geometricPrecision";
    const canvas = (font, text) => ((c.font = font), c.measureText(text).width);
    const el = document.body.appendChild(document.createElement("span"));
    const text = "Before 2027 begins,";
    el.textContent = text;
    el.style.cssText =
      'position:absolute;white-space:pre;letter-spacing:0;text-rendering:geometricPrecision;font:900 88px "Merriweather Display"';
    const dom = (opsz) => {
      el.style.fontVariationSettings = `"opsz" ${opsz}`;
      return el.getBoundingClientRect().width;
    };
    const drawn = canvas('900 88px "Merriweather Display"', text);
    // A faked italic keeps the upright's widths; a real one has its own.
    const slant = (style) => canvas(`${style} 700 100px "Source Serif 4"`, "continue");
    return {
      own: Math.abs(drawn - dom(88)),
      display: Math.abs(drawn - dom(144)),
      italic: Math.abs(slant("italic") - slant("normal")),
    };
  });
  assert(result.own < 0.1, "optical size should follow the font size");
  assert(result.display > 10 && result.italic > 5);
}
await separate;

assert.deepEqual(errors, []);
await browser.close();
console.log("Passed browser tests: fonts, export, batch, controls, templates, smart-fit, overflow, long words, contrast, migration, approved design, emphasis, optical size");
