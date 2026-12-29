import { useLayoutEffect, useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Download,
  Highlighter,
  Italic,
  AlignLeft,
  AlignCenter,
  Layers,
  Check,
  RotateCcw,
  Plus,
  X,
  Upload,
  ImageDown,
  PenLine,
  SlidersHorizontal,
} from "lucide-react";
import JSZip from "jszip/dist/jszip.min.js";
import { draw, initial, themes, Post } from "./render";
const key = "nigute-studio-v1";
function load(): Post {
  try {
    return JSON.parse(localStorage.getItem(key) || "null") || initial;
  } catch {
    return initial;
  }
}
function save(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.download = name;
  a.href = URL.createObjectURL(blob);
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
function png(c: HTMLCanvasElement) {
  return new Promise<Blob>((yes, no) =>
    c.toBlob((b) => (b ? yes(b) : no(Error("Export failed")))),
  );
}
const sample = [
  { title: initial.title, body: initial.body, closing: initial.closing },
  {
    title: "Small expenses add up.",
    body: "$5 a day is *$1,825* a year.\n\n$10 a day is *$3,650* a year.",
    closing: "Which habit is worth keeping?",
  },
];
function App() {
  const [p, set] = useState(load),
    [size, fit] = useState(60),
    [style, tab] = useState(false),
    [status, msg] = useState(""),
    [saved, stored] = useState(false),
    [busy, wait] = useState(false);
  const cv = useRef<HTMLCanvasElement>(null),
    area = useRef<HTMLTextAreaElement>(null),
    dialog = useRef<HTMLDialogElement>(null);
  function edit(patch: Partial<Post>) {
    set({ ...p, ...patch });
    msg("");
  }
  useLayoutEffect(() => {
    fit(draw(cv.current!, p));
    try {
      localStorage.setItem(key, JSON.stringify(p));
      stored(true);
    } catch {
      stored(false);
    }
  }, [p]);
  function format(symbol: string) {
    const t = area.current!,
      a = t.selectionStart,
      b = t.selectionEnd,
      v = t.value;
    if (a === b) {
      msg("Select a word or phrase in the body first.");
      t.focus();
      return;
    }
    const l = symbol.length,
      undo = v.slice(a - l, a) === symbol && v.slice(b, b + l) === symbol;
    const start = undo ? a - l : a + l;
    edit({
      body: undo
        ? v.slice(0, a - l) + v.slice(a, b) + v.slice(b + l)
        : v.slice(0, a) + symbol + v.slice(a, b) + symbol + v.slice(b),
    });
    requestAnimationFrame(() => {
      t.focus();
      t.setSelectionRange(start, start + b - a);
    });
  }
  async function batch(file: File) {
    wait(true);
    msg("");
    try {
      const items = JSON.parse(await file.text());
      if (!Array.isArray(items) || !items.length || items.length > 50)
        throw Error("Choose an array of 1–50 posts.");
      const zip = new JSZip(),
        el = document.createElement("canvas");
      for (const [i, v] of items.entries()) {
        if (
          !v ||
          typeof v.body !== "string" ||
          !v.body.trim() ||
          ["title", "closing", "handle"].some(
            (k) => k in v && typeof v[k] !== "string",
          ) ||
          JSON.stringify(v).length > 6000
        )
          throw Error("Check the text fields in post " + (i + 1));
        if (
          !draw(el, {
            ...p,
            title: v.title ?? "",
            body: v.body,
            closing: v.closing ?? "",
            handle: v.handle ?? p.handle,
          })
        )
          throw Error("Shorten post " + (i + 1));
        zip.file(
          "NiGute-" + String(i + 1).padStart(2, "0") + ".png",
          await png(el),
        );
      }
      save(await zip.generateAsync({ type: "blob" }), "NiGute-posts.zip");
      msg(items.length + " posts exported.");
    } catch (e) {
      msg(e instanceof Error ? e.message : "Check your JSON file.");
    } finally {
      wait(false);
    }
  }
  const field = (name: "title" | "closing" | "handle", label: string) => (
    <label>
      {label}
      <input
        value={p[name]}
        maxLength={200}
        onChange={(e) => edit({ [name]: e.target.value })}
      />
    </label>
  );
  return (
    <>
      <header>
        <b className="brand">
          N<span>i</span>
        </b>
        <strong>NiGute</strong>
        <span className="sub">Post Studio</span>
        <div className="space" />
        <small>{saved ? "Saved locally" : "Session only"}</small>
        <button
          onClick={() => {
            msg("");
            dialog.current!.showModal();
          }}
        >
          <Layers />
          Batch
        </button>
        <button
          className="primary"
          disabled={!size || !(p.title + p.body + p.closing).trim()}
          onClick={async () => {
            try {
              save(await png(cv.current!), "NiGute-post.png");
            } catch {
              msg("Export failed. Try again.");
            }
          }}
        >
          <Download />
          Export PNG
        </button>
      </header>
      <main>
        <aside>
          <section>
            <h2>Post editor</h2>
            <button
              title="New post"
              onClick={() => {
                if (confirm("Clear text and keep the design?"))
                  edit({ title: "", body: "", closing: "" });
              }}
            >
              <Plus />
              New
            </button>
          </section>
          <nav>
            <button className={!style ? "on" : ""} onClick={() => tab(false)}>
              <PenLine />
              Content
            </button>
            <button className={style ? "on" : ""} onClick={() => tab(true)}>
              <SlidersHorizontal />
              Style
            </button>
          </nav>
          {!style ? (
            <>
              {field("title", "Headline")}
              <section className="tools">
                <label htmlFor="body">Body</label>
                <button title="Toggle emphasis" onClick={() => format("*")}>
                  <Italic />
                  Emphasis
                </button>
                <button title="Toggle highlight" onClick={() => format("==")}>
                  <Highlighter />
                  Highlight
                </button>
              </section>
              <textarea
                id="body"
                ref={area}
                value={p.body}
                maxLength={3000}
                onChange={(e) => edit({ body: e.target.value })}
              />
              <small>Select text above to format it.</small>
              {field("closing", "Closing line")}
              {field("handle", "Signature")}
            </>
          ) : (
            <>
              <label>
                Typeface
                <select
                  value={p.font}
                  onChange={(e) => edit({ font: e.target.value })}
                >
                  {[
                    "Georgia",
                    "Times New Roman",
                    "Arial",
                    "Trebuchet MS",
                    "Courier New",
                  ].map((f) => (
                    <option key={f}>{f}</option>
                  ))}
                </select>
              </label>
              <label>
                Text size · {p.size} px
                <input
                  type="range"
                  min="30"
                  max="90"
                  value={p.size}
                  onChange={(e) => edit({ size: +e.target.value })}
                />
              </label>
              <nav>
                {[false, true].map((v, i) => (
                  <button
                    key={i}
                    className={v === p.center ? "on" : ""}
                    onClick={() => edit({ center: v })}
                  >
                    {v ? (
                      <>
                        <AlignCenter />
                        Center
                      </>
                    ) : (
                      <>
                        <AlignLeft />
                        Left
                      </>
                    )}
                  </button>
                ))}
              </nav>
              <label className="check">
                <input
                  type="checkbox"
                  checked={p.marker}
                  onChange={() => edit({ marker: !p.marker })}
                />
                Highlight headline
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={p.grain}
                  onChange={() => edit({ grain: !p.grain })}
                />
                Paper texture
              </label>
            </>
          )}
          <button
            className="reset"
            onClick={() => {
              if (confirm("Replace your draft with the original example?"))
                edit(initial);
            }}
          >
            <RotateCcw />
            Restore example
          </button>
          {!dialog.current?.open && status && <p role="status">{status}</p>}
        </aside>
        <article>
          <section>
            <h3>Live preview</h3>
            <select
              aria-label="Format"
              value={p.height}
              onChange={(e) => edit({ height: +e.target.value })}
            >
              <option value={1350}>Portrait · 4:5</option>
              <option value={1080}>Square · 1:1</option>
              <option value={1920}>Story · 9:16</option>
            </select>
          </section>
          <div className="stage">
            <canvas
              aria-label="Post preview"
              ref={cv}
              style={{
                width:
                  "min(100%, (100dvh - 284px) * " +
                  1080 / p.height +
                  ", 570px)",
              }}
            />
            <small>
              {size
                ? "1080 × " +
                  p.height +
                  " px" +
                  (size < p.size ? " · Auto-fit to " + size + " px" : "")
                : "Too much text. Shorten your post to export."}
            </small>
          </div>
          <footer>
            {themes.map(([name, bg, ink, accent], i) => (
              <button
                key={name}
                aria-pressed={i === p.theme}
                onClick={() => edit({ theme: i })}
              >
                <b style={{ background: bg, color: ink }}>
                  A<i style={{ color: accent }}>a</i>
                </b>
                {name}
                {i === p.theme && <Check />}
              </button>
            ))}
          </footer>
        </article>
      </main>
      <dialog ref={dialog} onClose={() => msg("")}>
        <section>
          <h2>Batch export</h2>
          <button aria-label="Close" onClick={() => dialog.current!.close()}>
            <X />
          </button>
        </section>
        <p>
          Use your current style and format for up to 50 posts. Each JSON entry
          needs a body. Title, closing and handle are optional.
        </p>
        <button
          onClick={() =>
            save(new Blob([JSON.stringify(sample, null, 2)]), "sample.json")
          }
        >
          <ImageDown />
          Download sample JSON
        </button>
        <label className="primary">
          <Upload />
          {busy ? "Preparing ZIP…" : "Choose JSON and export ZIP"}
          <input
            hidden
            type="file"
            accept=".json"
            disabled={busy}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) batch(f);
              e.target.value = "";
            }}
          />
        </label>
        <p role="status">{status}</p>
      </dialog>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
