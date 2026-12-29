import { build } from "esbuild";
import fs from "node:fs";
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
    `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>NiGute • Post Studio</title><style>${fs.readFileSync("style.css")}</style><div id="root"></div><script>${out.text.replaceAll(/<\/script/gi, "<\\/script")}</script></html>`,
  );
}
await bundle();
if (process.argv.includes("--watch"))
  for (const f of ["main.tsx", "render.ts", "style.css"])
    fs.watchFile(f, { interval: 400 }, () => bundle().catch(console.error));
