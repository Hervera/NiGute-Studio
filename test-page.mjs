// Shared by the browser tests: the built NiGute.html in an installed Google
// Chrome, offline. BROWSER=firefox or webkit uses Playwright's own builds.
import { readFile } from "node:fs/promises";
import * as playwright from "playwright-core";

const url = new URL("NiGute.html", import.meta.url).href;
export const engine = process.env.BROWSER || "chrome";
const launch = () =>
  engine === "chrome"
    ? playwright.chromium.launch({ channel: "chrome" })
    : playwright[engine].launch();
const first = await launch(),
  browsers = [first];
export const browser = {
  newPage: (options) => first.newPage(options),
  close: () => Promise.all(browsers.map((b) => b.close())),
};
/** Firefox types only into its focused page, so there each page has its own. */
async function place() {
  if (engine !== "firefox") return first;
  const own = await launch();
  browsers.push(own);
  return own;
}
export const errors = [];
export async function open(storage = {}) {
  const context = await (await place()).newContext({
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
export const ready = (page) => page.waitForSelector(".stage small:has-text('1080 ×')");
export const info = (page) => page.textContent(".stage small");
export const draft = (page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem("nigute-studio-v2")));
export const preview = (page) =>
  page.evaluate(() => document.querySelector(".frame canvas").toDataURL());
// Chrome can take seconds to encode its first PNG on a busy machine.
export const download = async (page, act) => {
  const [d] = await Promise.all([page.waitForEvent("download", { timeout: 20000 }), act()]);
  return readFile(await d.path());
};
/** Compares decoded pixels, returning how many channel values differ. */
export const difference = (page, a, b) =>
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
export const asUrl = (buffer) => "data:image/png;base64," + buffer.toString("base64");
export const tab = (page, name) => page.click(`nav button:has-text("${name}")`);
export const group = (page, name) =>
  page.locator("details", {
    has: page.locator("summary", { hasText: new RegExp(`^${name}$`) }),
  });
