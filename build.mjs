import { build } from "esbuild";
import fs from "node:fs";
// Fonts are inlined so the single HTML file works offline.
const fontCss = fs
  .readFileSync("fonts/fonts.css", "utf8")
  .replace(
    /url\(\.\/([\w.-]+)\)/g,
    (_, f) =>
      `url(data:font/woff2;base64,${fs.readFileSync("fonts/" + f, "base64")})`,
  );
// Each copy of the fonts must carry its copyright notice and licence.
const licences = fs
  .readdirSync("fonts/licenses")
  .map((f) => fs.readFileSync("fonts/licenses/" + f, "utf8").trim());
const notices =
  licences.map((l) => l.split("\n")[0]).join("\n") +
  "\n\n" +
  licences[0].slice(licences[0].indexOf("This Font Software"));
const comment = `Bundled fonts\n${notices}`.replaceAll(/-{2,}/g, "");
async function bundle() {
  const [out] = (
    await build({
      entryPoints: ["main.tsx"],
      bundle: true,
      minify: true,
      write: false,
      define: { "process.env.NODE_ENV": '"production"' },
    })
  ).outputFiles;
  fs.writeFileSync(
    "NiGute.html",
    `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>NiGute • Post Studio</title><!--\n${comment}\n--><style>${fontCss}</style><style>${fs.readFileSync("style.css")}</style><div id="root"></div><script>${out.text.replaceAll(/<\/script/gi, "<\\/script")}</script></html>`,
  );
}
await bundle();
if (process.argv.includes("--watch"))
  for (const f of fs
    .readdirSync(".")
    .filter((f) => /\.(tsx?|css)$/.test(f)))
    fs.watchFile(f, { interval: 400 }, () => bundle().catch(console.error));
