import { useEffect, useLayoutEffect, useState, useRef } from "react";
import type { CSSProperties } from "react";
import { createRoot } from "react-dom/client";
import {
  Download,
  LayoutGrid,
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
import { batchPost, batchSample } from "./batch.ts";
import { ContentPanel } from "./content-panel.tsx";
import { ensureFonts, fontNotice, fontsReady } from "./fonts.ts";
import { Gallery } from "./gallery.tsx";
import { useHistory } from "./history.ts";
import type { Layout } from "./layout.ts";
import { PlatformBar, SafeAreas } from "./platform-bar.tsx";
import { initial, noContent } from "./post.ts";
import type { Post, SectionKey } from "./post.ts";
import { contrastNotice, draw } from "./render.ts";
import {
  loadDraft,
  loadFavourites,
  loadKit,
  loadTemplates,
  saveDraft,
  saveFavourites,
  saveKit,
  saveTemplates,
} from "./storage.ts";
import { StylePanel } from "./style-panel.tsx";
import { applyScheme, hasContent, kindOf } from "./templates.ts";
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
const sizeNames: Partial<Record<SectionKey, string>> = {
  title: "headline",
  intro: "intro",
  body: "body",
  items: "list",
  label: "labels",
  closing: "closing",
};
function App() {
  const { value: p, edit: change, ...history } = useHistory(loadDraft);
  const [layout, setLayout] = useState<Layout | null>(null),
    [notice, setNotice] = useState(""),
    [templates, setTemplates] = useState(loadTemplates),
    [favourites, setFavourites] = useState(loadFavourites),
    [kit, setKit] = useState(loadKit),
    [browsing, browse] = useState(false),
    [guides, showGuides] = useState(false),
    [style, tab] = useState(false),
    [status, msg] = useState(""),
    [saved, stored] = useState(false),
    [busy, wait] = useState(false);
  const cv = useRef<HTMLCanvasElement>(null),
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
      setLayout(draw(cv.current!, p, kit));
      setNotice(fontNotice(p, kit));
    };
    // Never measure or paint with a fallback: wait until the faces are ready.
    if (fontsReady(p, kit)) paint();
    else {
      setLayout(null);
      ensureFonts(p, kit).then(
        () => current && paint(),
        () => current && setNotice("A font could not be loaded."),
      );
    }
    stored(saveDraft(p));
    return () => {
      current = false;
    };
  }, [p, kit]);
  const storeTemplates = (list: typeof templates) => {
    if (!saveTemplates(list)) return false;
    setTemplates(list);
    return true;
  };
  const { undo, redo } = history;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey || document.querySelector("dialog[open]")) return;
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
  const { schemes } = kindOf(p);
  const contrastWarning = layout ? contrastNotice(p, layout) : "";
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
        const post = batchPost(p, v);
        if (!post) throw Error("Check the text fields in post " + (i + 1));
        await ensureFonts(post, kit);
        if (draw(el, post, kit).overflow === "canvas")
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
          disabled={!layout || cutOff || !hasContent(p)}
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
                  edit({ ...noContent, before: p.before, after: p.after });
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
            <ContentPanel post={p} edit={edit} kit={kit} notify={msg} />
          ) : (
            <StylePanel
              post={p}
              edit={update}
              templates={templates}
              setTemplates={storeTemplates}
              kit={kit}
              setKit={(next) => {
                setKit(next);
                if (!saveKit(next)) msg("The brand settings could not be saved in this browser.");
              }}
              browse={() => browse(true)}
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
          <section className="top">
            <h3>Live preview</h3>
          <PlatformBar
            post={p}
            edit={edit}
            kit={kit}
            setKit={(next) => {
              setKit(next);
              saveKit(next);
            }}
            guides={guides}
            showGuides={showGuides}
          />
          </section>
          <div className="stage">
            <div className="frame" style={{ "--ratio": p.width / p.height } as CSSProperties}>
              <canvas aria-label="Post preview" ref={cv} />
              {guides && <SafeAreas platform={p.platform} kit={kit} />}
            </div>
            <small>
              {layout
                ? p.width +
                  " × " +
                  p.height +
                  " px" +
                  (layout.fitted
                    ? " · Smart-fit: " +
                      (Object.keys(sizeNames) as SectionKey[])
                        .filter((k) => layout.lines.some((l) => l.section === k))
                        .map((k) => sizeNames[k] + " " + layout.sizes[k])
                        .join(", ") +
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
            <button className="all" onClick={() => browse(true)}>
              <LayoutGrid />
              Templates
            </button>
            {schemes.length > 1 &&
              schemes.map((t) => {
                const active = p.kind === "classic"
                  ? t.id === p.template
                  : t.background === p.background &&
                      t.accent === p.emphasis &&
                      t.ink === p.styles.body.color;
                return (
                  <button
                    key={t.id}
                    aria-pressed={active}
                    onClick={() => update((post) => applyScheme(post, t))}
                  >
                    <b style={{ background: t.background, color: t.ink }}>
                      A<i style={{ color: t.accent }}>a</i>
                    </b>
                    {t.name}
                    {active && <Check />}
                  </button>
                );
              })}
          </footer>
        </article>
      </main>
      <Gallery
        open={browsing}
        onClose={() => browse(false)}
        post={p}
        kit={kit}
        edit={update}
        templates={templates}
        setTemplates={storeTemplates}
        favourites={favourites}
        setFavourites={(ids) => {
          setFavourites(ids);
          saveFavourites(ids);
        }}
      />
      <dialog ref={dialog} onClose={() => msg("")}>
        <section>
          <h2>Batch export</h2>
          <button aria-label="Close" onClick={() => dialog.current!.close()}>
            <X />
          </button>
        </section>
        <p>
          Use your current style and format for up to 50 posts. The sample file
          lists the fields of your current template.
        </p>
        <button
          onClick={() =>
            save(new Blob([JSON.stringify(batchSample(p), null, 2)]), "sample.json")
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
