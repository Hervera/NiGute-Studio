import assert from "node:assert/strict";
import { draw, initial } from "./render.ts";
import JSZip from "jszip/dist/jszip.min.js";
import { readFileSync } from "node:fs";
const html = readFileSync("NiGute.html", "utf8");
new Function(
  html.slice(html.indexOf("<script>") + 8, html.lastIndexOf("</script>")),
);
const text = [];
const ctx = {
  measureText(t) {
    return {
      width: [...t].length * parseFloat(this.font.match(/[\d.]+px/)[0]) * 0.52,
    };
  },
  fillRect() {},
  fillText(t, x, y) {
    assert(x >= 0 && y <= canvas.height);
    text.push(t);
  },
  createPattern() {},
  createImageData() {
    return { data: new Uint8Array(1024) };
  },
  putImageData() {},
  lineTo() {},
  beginPath() {},
  closePath() {},
  fill() {},
};
const canvas = { getContext: () => ctx };
globalThis.document = { createElement: () => ({ ...canvas }) };
for (const height of [1080, 1350, 1920])
  for (let theme = 0; theme < 4; theme++) {
    text.length = 0;
    assert(draw(canvas, { ...initial, height, theme }) > 0);
    assert.equal(canvas.width, 1080);
    assert.equal(canvas.height, height);
    assert.equal(
      text.join("").replaceAll(" ", ""),
      [initial.title, initial.body, initial.closing, initial.handle]
        .join("")
        .replace(/[\s*]/g, ""),
    );
  }
assert.equal(draw(canvas, { ...initial, body: "long text ".repeat(300) }), 0);
const z = new JSZip();
z.file("test", "ok");
assert((await z.generateAsync({ type: "uint8array" })).length > 100);
console.log(
  "Passed 12 mock canvas layout tests, overflow, JS parse and ZIP creation",
);
