// Two sheets for review, drawn by the built app: every signature style on three
// templates, and one post signed for each platform. Run npm run build:offline first.
import { writeFile } from "node:fs/promises";
import { defaultKit, signModes } from "../src/model/kit.ts";
import { initial } from "../src/model/post.ts";
import { networks, socials } from "../src/model/social.ts";
import { templateFor } from "../src/model/templates.ts";
import { browser, errors, open, preview, ready } from "../tests/test-page.mjs";

const pages = await Promise.all([open(), open(), open()]),
  [page] = pages;
async function picture(page, id, patch) {
  const t = templateFor(id),
    draft = { ...initial, ...t.example, ...t.design, template: id, ...patch };
  await page.evaluate(
    ([d, k]) => {
      localStorage.setItem("nigute-studio-v2", JSON.stringify(d));
      localStorage.setItem("nigute-studio-kit", JSON.stringify(k));
    },
    [draft, defaultKit],
  );
  await page.reload();
  await ready(page);
  return preview(page);
}
const sheet = await browser.newPage({ viewport: { width: 2000, height: 600 } });
async function save(name, html) {
  await sheet.setContent(
    `<style>body{margin:0;padding:40px;background:#e4eae8;font:600 21px "DM Sans",Arial;color:#143832}
    h1{font-size:30px;margin:0 0 6px}p{font-weight:400;margin:0 0 28px}figure{margin:0}img{display:block;width:100%}
    .styles{display:grid;grid-template-columns:230px repeat(3,1fr);gap:14px 18px;align-items:center}
    .styles img{height:215px;object-fit:cover}
    .platforms{display:grid;grid-template-columns:repeat(4,1fr);gap:20px}.platforms img{margin-bottom:10px}</style>${html}`,
  );
  await sheet.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
  await writeFile(`examples/${name}.jpg`, await sheet.screenshot({ fullPage: true, type: "jpeg", quality: 90 }));
}
const columns = [["paper", "Paper", 84], ["lagoon", "Lagoon", 84], ["midnight-bold", "Midnight Bold", 100]];
// Each column has a page of its own, so the three are drawn side by side.
const drawn = await Promise.all(
  columns.map(async ([id], i) => {
    const list = [];
    for (const [signMode] of signModes)
      list.push(await picture(pages[i], id, { signMode, signText: "Guides for everyday life" }));
    return list;
  }),
);
let html = `<h1>Signature styles</h1><p>The part of each post around its signature.</p><div class="styles"><span></span>${columns.map(([, name]) => `<span>${name}</span>`).join("")}`;
signModes.forEach(([, label], row) => {
  html += `<span>${label}</span>`;
  columns.forEach(([, , at], i) => (html += `<img style="object-position:0 ${at}%" src="${drawn[i][row]}">`));
});
await save("signature-styles", html + "</div>");
html = `<h1>One post, four signatures</h1><p>Platform icon + username, all 1080 × 1350.</p><div class="platforms">`;
for (const id of networks)
  html += `<figure><img src="${await picture(page, "paper", { signMode: "icon-username", signPlatform: id })}">${socials[id].name}</figure>`;
await save("signature-platforms", html + "</div>");
await browser.close();
if (errors.length) throw Error(errors.join("\n"));
