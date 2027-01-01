// Shared by the browser tests, which drive an installed Google Chrome.
// BROWSER=firefox or webkit uses Playwright's own builds.
// TARGET chooses what they open: offline (NiGute.html with the network off, the
// default), preview (dist/ from npm run build) or dev (the development server).
import { existsSync } from "node:fs";
import { readFile, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import * as playwright from "playwright-core";
import { createServer, preview as servePreview } from "vite";

const root = fileURLToPath(new URL("..", import.meta.url)),
  cacheDir = `${root}node_modules/.vite-test-${process.pid}`,
  target = process.env.TARGET || "offline",
  servers = [];
// Each test run has servers of its own, on free ports, next to any you are using.
const addresses = {
  offline: async () => new URL("../NiGute.html", import.meta.url).href,
  async preview() {
    if (!existsSync(root + "dist/index.html")) throw Error("Run npm run build first.");
    const server = await servePreview({ root, logLevel: "error", preview: { port: 0, open: false } });
    servers.push(server);
    return `http://localhost:${server.httpServer.address().port}/`;
  },
  async dev() {
    const server = await createServer({ root, cacheDir, logLevel: "error", server: { port: 0, open: false } });
    servers.push(server);
    await server.listen();
    return `http://localhost:${server.httpServer.address().port}/`;
  },
};
const started = {};
const addressOf = (name) => (started[name] ??= addresses[name]());
export const engine = process.env.BROWSER || "chrome";
const launch = () =>
  engine === "chrome"
    ? playwright.chromium.launch({
        channel: "chrome",
        // Chrome's GPU can round a few pixels differently from one drawing to the next.
        args: process.env.CANVAS === "gpu" ? [] : ["--disable-gpu", "--disable-accelerated-2d-canvas"],
      })
    : playwright[engine].launch();
const first = await launch(),
  browsers = [first];
export const browser = {
  newPage: (options) => first.newPage(options),
  close: async () => {
    await Promise.all(browsers.map((b) => b.close()));
    await Promise.all(servers.map((s) => s.close()));
    await rm(cacheDir, { recursive: true, force: true });
  },
};
/** Firefox types only into its focused page, so there each page has its own. */
async function place() {
  if (engine !== "firefox") return first;
  const own = await launch();
  browsers.push(own);
  return own;
}
export const errors = [];
export async function open(storage = {}, from = target) {
  const url = await addressOf(from);
  const context = await (await place()).newContext({
    viewport: { width: 1440, height: 900 },
    offline: from === "offline",
  });
  context.setDefaultTimeout(15000);
  // Starting many pages at once on a busy computer takes longer than any one action.
  context.setDefaultNavigationTimeout(30000);
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    // Firefox reports fonts still loading when a test reloads the page (NS_BINDING_ABORTED).
    if (m.type() === "error" && !/downloadable font.*status=2152398850/.test(m.text())) errors.push(m.text());
  });
  page.on("dialog", (d) => d.accept());
  page.on("request", (r) => {
    if (/^https?:/.test(r.url()) && !r.url().startsWith(url)) errors.push("network: " + r.url());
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
export const ready = (page) => page.waitForSelector(".stage small:has-text('1080 ×')", { timeout: 20000 });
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
