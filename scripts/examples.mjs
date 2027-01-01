// Exports each new template's example through the built app, and one sheet that
// shows every template side by side. Run npm run build:offline first.
import { mkdir, writeFile } from "node:fs/promises";
import { templates } from "../src/model/templates.ts";
import { asUrl, browser, download, open, preview, ready } from "../tests/test-page.mjs";

await mkdir("examples", { recursive: true });
const page = await open(),
  pictures = [];
for (const [i, t] of templates.entries()) {
  await page.click("footer .all");
  await page.locator(".card", { has: page.locator(`b:text-is("${t.name}")`) }).click();
  await page.click("text=Use with example text");
  await ready(page);
  if (i >= 4) {
    const png = await download(page, () => page.click("header >> text=Export PNG"));
    await writeFile(`examples/${t.id}.png`, png);
    pictures.push([t.name, asUrl(png)]);
  } else pictures.push([t.name, await preview(page)]);
}
await page.setViewportSize({ width: 2200, height: 900 });
await page.setContent(
  `<style>body{margin:0;padding:40px;background:#e4eae8;font:600 26px "DM Sans",Arial;color:#143832;display:grid;grid-template-columns:repeat(5,1fr);gap:36px 28px}figure{margin:0}img{width:100%;display:block;margin-bottom:12px}</style>` +
    pictures.map(([name, src]) => `<figure><img src="${src}">${name}</figure>`).join(""),
);
await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
await page.screenshot({ path: "examples/comparison.jpg", type: "jpeg", quality: 90, fullPage: true });
await browser.close();
