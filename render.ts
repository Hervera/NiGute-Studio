export const themes = [
  ["Paper", "#fff7e9", "#24221e", "#006d68", "#dcff38"],
  ["Lagoon", "#004c49", "#fffcf0", "#ddff48", "#d9ff38"],
  ["Blush", "#ffe7db", "#462329", "#9b3643", "#ffb090"],
  ["Midnight", "#17223c", "#fff8ef", "#a9d6ff", "#bbceff"],
];
export const initial = {
  title: "Before 2027 begins,",
  body: "take a moment and ask yourself:\n\nWhat should I *stop* doing?\n\nWhat should I *continue* doing?\n\nWhat should I finally *start* doing?",
  closing: "Be honest with yourself.",
  handle: "@nigute.guides",
  theme: 0,
  height: 1350,
  size: 60,
  font: "Georgia",
  center: false,
  grain: true,
  marker: true,
};
export type Post = typeof initial;
type Token = {
  text: string;
  font: string;
  color: string;
  w: number;
  mark: boolean;
};
export function draw(canvas: HTMLCanvasElement, p: Post) {
  const [, bg, ink, accent, lime] = themes[p.theme];
  const c = canvas.getContext("2d")!;
  canvas.width = 1080;
  canvas.height = p.height;
  c.fillStyle = bg;
  c.fillRect(0, 0, 1080, p.height);
  let seed = 321;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  if (p.grain) {
    const tile = document.createElement("canvas");
    tile.width = tile.height = 256;
    const t = tile.getContext("2d")!,
      img = t.createImageData(256, 256);
    for (let i = 0; i < img.data.length; i += 4) {
      img.data.fill(rand() > 0.52 ? 255 : 0, i, i + 3);
      img.data[i + 3] = rand() * 16;
    }
    t.putImageData(img, 0, 0);
    c.fillStyle = c.createPattern(tile, "repeat")!;
    c.fillRect(0, 0, 1080, p.height);
  }
  function layout(s: number, paint = false, offset = 0) {
    let y = offset;
    function block(value: string, size: number, kind: string, gap: number) {
      if (!value.trim()) return;
      if (y > offset) y += gap * s;
      const title = kind === "title",
        foot = kind === "foot";
      for (const line of value.trim().split("\n")) {
        if (!line.trim()) {
          y += s * 0.62;
          continue;
        }
        let row: Token[] = [],
          width = 0;
        function flush() {
          if (!row.length) return;
          let x = p.center ? (1080 - width) / 2 : 86;
          const base = y + size;
          if (paint) {
            const bar = (left: number, w: number) => {
              c.fillStyle = lime;
              c.beginPath();
              for (let i = 0; i <= 50; i++)
                c.lineTo(
                  left + (w * i) / 50,
                  base - size * 0.78 + rand() * 4 - i * 0.09,
                );
              for (let i = 50; i >= 0; i--)
                c.lineTo(
                  left + (w * i) / 50,
                  base + size * 0.12 + rand() * 4 - i * 0.09,
                );
              c.closePath();
              c.fill();
            };
            if (title && p.marker) bar(x - 12, width + 24);
            for (const a of row) {
              if (a.mark) bar(x - 3, a.w + 6);
              c.font = a.font;
              c.fillStyle = a.color;
              c.fillText(a.text, x, base);
              x += a.w;
            }
          }
          y += size * 1.3;
          row = [];
          width = 0;
        }
        let mode = "";
        for (const part of line.split(/(\*|==)/)) {
          if (part === "*" || part === "==") {
            mode = mode === part ? "" : part;
            continue;
          }
          for (let word of part.split(/( +)/).filter(Boolean)) {
            const mark = mode === "==",
              em = mode === "*";
            const font =
              (em || kind === "close" ? "italic " : "") +
              (title || em || kind === "close" ? "bold " : "") +
              size +
              "px " +
              (foot ? "Arial" : p.font) +
              ", serif";
            c.font = font;
            function add(text: string) {
              const w = c.measureText(text).width;
              if (width + w > 908) flush();
              if (!row.length && !text.trim()) return;
              row.push({
                text,
                font,
                w,
                color:
                  mark || (title && p.marker)
                    ? "#17211e"
                    : foot || em
                      ? accent
                      : ink,
                mark,
              });
              width += w;
            }
            if (c.measureText(word).width > 908) {
              for (const ch of word) add(ch);
            } else add(word);
          }
        }
        flush();
      }
    }
    block(p.title, s * 1.45, "title", 0);
    block(p.body, s, "body", 0.44);
    block(p.closing, s * 1.04, "close", 0.98);
    block(p.handle, s * 0.58, "foot", 0.55);
    return y - offset;
  }
  let size = p.size;
  while (size > 26 && layout(size) > p.height - 160) size--;
  const h = layout(size);
  if (h > p.height - 160) return 0;
  layout(size, true, (p.height - h) / 2);
  return size;
}
