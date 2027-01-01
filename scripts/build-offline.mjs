// Bundles the whole application into NiGute.html, which opens without a server.
import { build } from "esbuild";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { fontNotice } from "./font-notice.mjs";

process.chdir(fileURLToPath(new URL("..", import.meta.url)));
// Fonts are inlined so the single HTML file works offline.
const fontCss = fs
  .readFileSync("fonts/fonts.css", "utf8")
  .replace(
    /url\(\.\/([\w.-]+)\)/g,
    (_, f) =>
      `url(data:font/woff2;base64,${fs.readFileSync("fonts/" + f, "base64")})`,
  );
const comment = fontNotice.replaceAll(/-{2,}/g, "");
async function bundle() {
  const [out] = (
    await build({
      entryPoints: ["src/main.tsx"],
      bundle: true,
      minify: true,
      write: false,
      define: { "process.env.NODE_ENV": '"production"' },
    })
  ).outputFiles;
  fs.writeFileSync(
    "NiGute.html",
    `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>NiGute • Post Studio</title><!--\n${comment}\n--><style>${fontCss}</style><style>${fs.readFileSync("src/style.css")}</style><div id="root"></div><script>${out.text.replaceAll(/<\/script/gi, "<\\/script")}</script></html>`,
  );
}
await bundle();
