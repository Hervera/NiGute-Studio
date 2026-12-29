import { useEffect, useLayoutEffect, useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Download,
  Highlighter,
  Italic,
  Layers,
  Check,
  RotateCcw,
  Plus,
  X,
  Upload,
  ImageDown,
  PenLine,
  SlidersHorizontal,
  Undo2,
  Redo2,
} from "lucide-react";
import JSZip from "jszip/dist/jszip.min.js";
import { ensureFonts, fontNotice, fontsReady } from "./fonts.ts";
import { useHistory } from "./history.ts";
import type { Layout } from "./layout.ts";
import { initial, themes, withTheme } from "./post.ts";
import type { Post } from "./post.ts";
import { contrastNotice, draw } from "./render.ts";
import {
  loadDraft,
  loadTemplates,
  saveDraft,
  saveTemplates,
} from "./storage.ts";
import { StylePanel } from "./style-panel.tsx";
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
  {
    title: initial.title,
    intro: initial.intro,
    body: initial.body,
    closing: initial.closing,
  },
  {
    title: "Small expenses add up.",
    body: "$5 a day is *$1,825* a year.\n\n$10 a day is *$3,650* a year.",
    closing: "Which habit is worth keeping?",
  },
];
function App() {
  const { value: p, edit: change, ...history } = useHistory(loadDraft);
  const [layout, setLayout] = useState<Layout | null>(null),
    [notice, setNotice] = useState(""),
    [templates, setTemplates] = useState(loadTemplates),
    [style, tab] = useState(false),
    [status, msg] = useState(""),
    [saved, stored] = useState(false),
    [busy, wait] = useState(false);
  const cv = useRef<HTMLCanvasElement>(null),
    area = useRef<HTMLTextAreaElement>(null),
    dialog = useRef<HTMLDialogElement>(null);
  function update(next: (post: Post) => Post, tag?: string) {
    change(next, tag);
    msg("");
  }
  function edit(patch: Partial<Post>, tag?: string) {
    update((post) => ({ ...post, ...patch }), tag);
  }
  useLayoutEffect(() => {
    let current = true;
    const paint = () => {
      setLayout(draw(cv.current!, p));
      setNotice(fontNotice(p));
    };
    // Never measure or paint with a fallback: wait until the faces are ready.
    if (fontsReady(p)) paint();
    else {
      setLayout(null);
      ensureFonts(p).then(
        () => current && paint(),
        () => current && setNotice("A font could not be loaded."),
      );
    }
    stored(saveDraft(p));
    return () => {
      current = false;
    };
  }, [p]);
  const { undo, redo } = history;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey || dialog.current?.open) return;
      const k = e.key.toLowerCase();
      if (k !== "z" && !(k === "y" && e.ctrlKey)) return;
      e.preventDefault();
      if (k === "y" || e.shiftKey) redo();
      else undo();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [undo, redo]);
  const cutOff = layout?.overflow === "canvas";
  const warning = !layout
    ? ""
    : cutOff
      ? `Content is too ${layout.sides.x ? "wide" : "tall"} for the canvas and would be cut off. Shorten the text, reduce sizes or ${layout.sides.x ? "increase horizontal padding" : "spacing"}` +
        (p.smartFit ? "." : ", or turn on Smart-fit.")
      : layout.overflow === "padding"
        ? `Content runs into the ${layout.sides.y ? "vertical" : "horizontal"} padding.`
        : "";
  const contrastWarning = layout ? contrastNotice(p, layout) : "";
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
          ["title", "intro", "closing", "handle"].some(
            (k) => k in v && typeof v[k] !== "string",
          ) ||
          JSON.stringify(v).length > 6000
        )
          throw Error("Check the text fields in post " + (i + 1));
        const post = {
          ...p,
          title: v.title ?? "",
          intro: v.intro ?? "",
          body: v.body,
          closing: v.closing ?? "",
          handle: v.handle ?? p.handle,
        };
        await ensureFonts(post);
        if (draw(el, post).overflow === "canvas")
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
  const field = (name: "title" | "intro" | "closing" | "handle", label: string) => (
    <label>
      {label}
      <input
        value={p[name]}
        maxLength={200}
        onChange={(e) => edit({ [name]: e.target.value }, name)}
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
          disabled={!layout || cutOff || !(p.title + p.intro + p.body + p.closing).trim()}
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
            <div className="space" />
            <button
              title="Undo"
              aria-label="Undo"
              disabled={!history.canUndo}
              onClick={undo}
            >
              <Undo2 />
            </button>
            <button
              title="Redo"
              aria-label="Redo"
              disabled={!history.canRedo}
              onClick={redo}
            >
              <Redo2 />
            </button>
            <button
              title="New post"
              onClick={() => {
                if (confirm("Clear text and keep the design?"))
                  edit({ title: "", intro: "", body: "", closing: "" });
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
              {field("intro", "Introduction (optional)")}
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
                onChange={(e) => edit({ body: e.target.value }, "body")}
              />
              <small>Select text above to format it.</small>
              {field("closing", "Closing line")}
              {field("handle", "Signature")}
            </>
          ) : (
            <StylePanel
              post={p}
              edit={update}
              templates={templates}
              setTemplates={(list) => {
                if (!saveTemplates(list)) return false;
                setTemplates(list);
                return true;
              }}
              notify={msg}
            />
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
              {layout
                ? "1080 × " +
                  p.height +
                  " px" +
                  (layout.fitted
                    ? " · Smart-fit: headline " +
                      layout.sizes.title +
                      (p.intro.trim() ? ", intro " + layout.sizes.intro : "") +
                      ", body " +
                      layout.sizes.body +
                      ", closing " +
                      layout.sizes.closing +
                      " px"
                    : "")
                : "Loading fonts…"}
            </small>
            {(warning || contrastWarning || notice) && (
              <p className="warning" role="alert">
                {[warning, contrastWarning, notice].filter(Boolean).join(" ")}
              </p>
            )}
          </div>
          <footer>
            {themes.map((t) => (
              <button
                key={t.id}
                aria-pressed={t.id === p.template}
                onClick={() =>
                  update((post) => ({
                    ...withTheme(post, t),
                    template: t.id,
                  }))
                }
              >
                <b style={{ background: t.background, color: t.ink }}>
                  A<i style={{ color: t.accent }}>a</i>
                </b>
                {t.name}
                {t.id === p.template && <Check />}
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
          needs a body. Title, intro, closing and handle are optional.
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
