import { useEffect, useLayoutEffect, useState, useRef } from "react";
import type { CSSProperties } from "react";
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
  Share2,
  ArrowLeftRight,
} from "lucide-react";
import JSZip from "jszip/dist/jszip.min.js";
import { batchPost, batchProblem, batchSample, batchUnused, captionHint } from "./model/batch.ts";
import { ContentPanel } from "./components/content-panel.tsx";
import { correctInks } from "./canvas/contrast.ts";
import { png, save } from "./lib/files.ts";
import { ensureFonts, fontNotice, fontsReady } from "./canvas/fonts.ts";
import { Gallery } from "./components/gallery.tsx";
import { useHistory } from "./lib/history.ts";
import type { Layout } from "./canvas/layout.ts";
import { cutOff as cutOffNotice } from "./model/outputs.ts";
import { PlatformExport } from "./components/platform-export.tsx";
import { PlatformBar, SafeAreas } from "./components/platform-bar.tsx";
import { NIGUTE_WORDMARK } from "./model/logo.ts";
import { PHONE_WIDTH, safeProblem } from "./model/platforms.ts";
import { initial, noContent, WIDTH } from "./model/post.ts";
import type { Post, SectionKey } from "./model/post.ts";
import { contrastNotice, draw } from "./canvas/render.ts";
import {
  loadDraft,
  loadFavourites,
  loadKit,
  loadTemplates,
  saveDraft,
  saveFavourites,
  saveKit,
  saveTemplates,
  storeAll,
} from "./lib/storage.ts";
import { DataPanel } from "./components/data-panel.tsx";
import { StylePanel } from "./components/style-panel.tsx";
import { applyScheme, hasContent, kindOf } from "./model/templates.ts";
const sizeNames: Partial<Record<SectionKey, string>> = {
  title: "headline",
  intro: "intro",
  body: "body",
  items: "list",
  label: "labels",
  closing: "closing",
};
export function App() {
  const { value: p, edit: change, ...history } = useHistory(loadDraft);
  const [layout, setLayout] = useState<Layout | null>(null),
    [notice, setNotice] = useState(""),
    [templates, setTemplates] = useState(loadTemplates),
    [favourites, setFavourites] = useState(loadFavourites),
    [kit, setKit] = useState(loadKit),
    [browsing, browse] = useState(false),
    [guides, showGuides] = useState(false),
    [phone, showPhone] = useState(false),
    [style, tab] = useState(false),
    [status, msg] = useState(""),
    [saved, stored] = useState(false),
    [busy, wait] = useState(false),
    [platformsOpen, exporting] = useState(false),
    [dataOpen, showData] = useState(false);
  const cv = useRef<HTMLCanvasElement>(null),
    dialog = useRef<HTMLDialogElement>(null),
    outputs = useRef<HTMLDialogElement>(null),
    transfer = useRef<HTMLDialogElement>(null);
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
    : layout.artworkCut
      ? "Something would be cut off: " + cutOffNotice(p, layout)
      : cutOff
      ? `Content is too ${layout.sides.x ? "wide" : "tall"} for the canvas and would be cut off. Shorten the text, reduce sizes or ${layout.sides.x ? "increase horizontal padding" : "spacing"}` +
        (p.smartFit ? "." : ", or turn on Smart-fit.")
      : layout.overflow === "padding"
        ? `Content runs into the ${layout.sides.y ? "vertical" : "horizontal"} padding.`
        : "";
  const warnings = warning ? [warning] : [];
  const { schemes } = kindOf(p);
  const contrastWarning = layout ? contrastNotice(p, layout) : "",
    correction = layout ? correctInks(p, layout) : {},
    safeWarning = p.fitSafe ? safeProblem(p, kit.zones) : "";
  if (safeWarning) warnings.push(safeWarning + " Until then content is not fitted to them.");
  if (contrastWarning) warnings.push(contrastWarning);
  if (notice) warnings.push(notice);
  // Text is measured in units of a picture 1080 wide, whatever its real size.
  const smallest = Math.min(...(layout?.lines ?? []).map((l) => l.size)) * (PHONE_WIDTH / WIDTH);
  async function batch(file: File) {
    wait(true);
    msg("");
    try {
      const items = JSON.parse(await file.text());
      if (!Array.isArray(items) || !items.length || items.length > 50)
        throw Error("Choose an array of 1–50 posts.");
      if (safeWarning) throw Error(safeWarning);
      // Everything is checked before anything is drawn, so a file is never half used.
      const problems = items.flatMap((v, i) => {
        const problem = batchProblem(p, v);
        return problem ? [`Post ${i + 1}: ${problem}`] : [];
      });
      if (problems.length)
        throw Error(
          [
            "Nothing was exported. Correct the file and try again.",
            ...problems.slice(0, 6),
            ...(problems.length > 6 ? [`And ${problems.length - 6} more.`] : []),
          ].join("\n"),
        );
      const zip = new JSZip(),
        el = document.createElement("canvas"),
        notes: string[] = [];
      for (const [i, v] of items.entries()) {
        const post = batchPost(p, v)!,
          unused = batchUnused(p, v);
        await ensureFonts(post, kit);
        const drawn = draw(el, post, kit);
        if (drawn.overflow === "canvas")
          throw Error(
            drawn.artworkCut
              ? `Post ${i + 1}: ${cutOffNotice(post, drawn)} Nothing was exported.`
              : "Shorten post " + (i + 1),
          );
        if (unused.length)
          notes.push(`Post ${i + 1}: this template does not show ${unused.join(", ")}.${captionHint(unused)}`);
        const faint = contrastNotice(post, drawn);
        if (faint) notes.push(`Post ${i + 1}: ${faint}`);
        zip.file(
          "NiGute-" + String(i + 1).padStart(2, "0") + ".png",
          await png(el),
        );
      }
      save(await zip.generateAsync({ type: "blob" }), "NiGute-posts.zip");
      msg(
        [
          items.length + " posts exported.",
          ...notes.slice(0, 6),
          ...(notes.length > 6 ? [`And ${notes.length - 6} more notes.`] : []),
        ].join("\n"),
      );
    } catch (e) {
      msg(e instanceof Error ? e.message : "Check your JSON file.");
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <header>
        <img className="brand" src={NIGUTE_WORDMARK} alt="NiGute" />
        <span className="sub">Post Studio</span>
        <div className="space" />
        <small>{saved ? "Saved locally" : "Session only"}</small>
        <button
          title="Export or import your studio data"
          onClick={() => {
            showData(true);
            transfer.current!.showModal();
          }}
        >
          <ArrowLeftRight />
          Data
        </button>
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
          disabled={!layout || !hasContent(p)}
          onClick={() => {
            exporting(true);
            outputs.current!.showModal();
          }}
        >
          <Share2 />
          Platforms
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
            <ContentPanel post={p} edit={edit} kit={kit} picture={{ canvas: cv, layout }} notify={msg} />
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
            phone={phone}
            showPhone={showPhone}
          />
          </section>
          <div className="stage">
            <div
              className={phone ? "frame phone" : "frame"}
              style={{ "--ratio": p.width / p.height, "--phone": PHONE_WIDTH + "px" } as CSSProperties}
            >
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
            {phone && layout && (
              <small>
                Phone preview, {PHONE_WIDTH} px wide
                {Number.isFinite(smallest) && ` · smallest text ${Math.round(smallest)} px`}. The
                export keeps its full size.
              </small>
            )}
            {warnings.length > 0 && (
              <div className="warning" role="alert">
                {warnings.join(" ")}
                {Object.keys(correction).length > 0 && (
                  <button onClick={() => edit(correction)}>Use readable word colours</button>
                )}
              </div>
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
      <dialog ref={outputs} onClose={() => exporting(false)}>
        {platformsOpen && (
          <PlatformExport post={p} kit={kit} close={() => outputs.current!.close()} />
        )}
      </dialog>
      <dialog ref={transfer} onClose={() => showData(false)}>
        {dataOpen && (
          <DataPanel
            data={{ draft: p, templates, favourites, kit }}
            replace={(data) => {
              if (!storeAll(data)) return false;
              // The draft is an ordinary edit, so Undo brings the previous one back.
              update(() => data.draft);
              setTemplates(data.templates);
              setFavourites(data.favourites);
              setKit(data.kit);
              return true;
            }}
            close={() => transfer.current!.close()}
          />
        )}
      </dialog>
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
