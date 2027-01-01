import { useEffect, useMemo, useRef, useState } from "react";
import { Copy, Pencil, RotateCcw, Save, Search, Star, Trash2, X } from "lucide-react";
import { ensureFonts } from "../canvas/fonts.ts";
import type { Kit } from "../model/kit.ts";
import { designOf, initial } from "../model/post.ts";
import type { Content, Design, Post, Template } from "../model/post.ts";
import { draw } from "../canvas/render.ts";
import { applyDesign, categories, hasContent, templates as builtIn } from "../model/templates.ts";
import type { Category } from "../model/templates.ts";

type Entry = {
  id: string;
  name: string;
  description: string;
  categories: Category[];
  design: Design;
  example: Content;
  custom: boolean;
};
function entries(custom: Template[]): Entry[] {
  return [
    ...builtIn.map((t) => ({ ...t, custom: false })),
    ...custom.map((t) => {
      const parent = builtIn.find((b) => b.design.kind === t.design.kind)!;
      return {
        ...t,
        description: `Your template, based on the ${parent.name} layout.`,
        categories: parent.categories,
        example: parent.example,
        custom: true,
      };
    }),
  ];
}

// Previews are real renders, made one at a time and kept while the app is open.
// Drawn near the size shown, or thin rules would drop out.
const CARD = 330,
  LARGE = 660;
const thumbs = new Map<string, HTMLCanvasElement>();
let queue: Promise<unknown> = Promise.resolve();
function thumbnail(post: Post, kit: Kit, width: number, wanted: () => boolean) {
  const key = JSON.stringify([post, kit, width]);
  const job = queue.then(async () => {
    const done = thumbs.get(key);
    if (done || !wanted()) return done;
    await ensureFonts(post, kit);
    // Lets clicks and typing through between two renders.
    await new Promise((next) => setTimeout(next));
    if (!wanted()) return;
    const full = document.createElement("canvas");
    draw(full, post, kit);
    const small = document.createElement("canvas");
    small.width = width;
    small.height = Math.round((width * post.height) / post.width);
    const c = small.getContext("2d")!;
    c.imageSmoothingQuality = "high";
    c.drawImage(full, 0, 0, small.width, small.height);
    if (thumbs.size > 60) thumbs.delete(thumbs.keys().next().value!);
    thumbs.set(key, small);
    return small;
  });
  queue = job.catch(() => {});
  return job;
}
function Thumb(props: { post: Post; kit: Kit; label: string; width: number }) {
  const { post, kit, label, width } = props;
  const ref = useRef<HTMLCanvasElement>(null),
    key = JSON.stringify([post, kit]);
  useEffect(() => {
    let current = true;
    thumbnail(post, kit, width, () => current).then(
      (image) => {
        const canvas = ref.current;
        if (!current || !image || !canvas) return;
        canvas.width = image.width;
        canvas.height = image.height;
        canvas.getContext("2d")!.drawImage(image, 0, 0);
        canvas.dataset.ready = "true";
      },
      () => {},
    );
    return () => {
      current = false;
    };
  }, [key]);
  return (
    <canvas
      ref={ref}
      role="img"
      aria-label={label}
      width={width}
      height={Math.round((width * post.height) / post.width)}
      style={{ background: post.background }}
    />
  );
}

const filters = ["All", ...categories, "My templates", "Favourites"] as const;
type Filter = (typeof filters)[number];

export function Gallery(props: {
  open: boolean;
  onClose: () => void;
  post: Post;
  kit: Kit;
  edit: (change: (post: Post) => Post) => void;
  templates: Template[];
  setTemplates: (list: Template[]) => boolean;
  favourites: string[];
  setFavourites: (ids: string[]) => void;
}) {
  const { open, onClose, post, kit, edit, templates, setTemplates, favourites, setFavourites } = props;
  const dialog = useRef<HTMLDialogElement>(null);
  const [filter, setFilter] = useState<Filter>("All"),
    [query, setQuery] = useState(""),
    [chosen, choose] = useState(post.template),
    [mine, showMine] = useState(false),
    [name, setName] = useState(""),
    [renaming, rename] = useState<string | null>(null),
    [status, say] = useState("");
  useEffect(() => {
    if (open && !dialog.current!.open) {
      choose(post.template);
      setFilter("All");
      setQuery("");
      showMine(false);
      rename(null);
      say("");
      dialog.current!.showModal();
    } else if (!open) dialog.current!.close();
  }, [open]);
  const all = useMemo(() => entries(templates), [templates]);
  const terms = query.trim().toLowerCase().split(/\s+/),
    shown = all.filter(
      (t) =>
        (filter === "All" ||
          (filter === "My templates"
            ? t.custom
            : filter === "Favourites"
              ? favourites.includes(t.id)
              : t.categories.includes(filter))) &&
        terms.every((word) =>
          [t.name, t.description, ...t.categories].join(" ").toLowerCase().includes(word),
        ),
    ),
    current = all.find((t) => t.id === chosen) ?? all[0];
  const example = (t: Entry): Post => ({ ...initial, ...t.example, ...t.design, template: t.id });
  const save = (list: Template[], message: string) => {
    const ok = setTemplates(list);
    say(ok ? message : "The template could not be saved in this browser.");
    return ok;
  };
  const add = (title: string, design: Design) => {
    const id = "custom-" + Date.now().toString(36);
    if (save([...templates, { id, name: title, design }], `Saved “${title}”.`)) choose(id);
  };
  const apply = (withExample: boolean) => {
    edit((p) => ({
      ...applyDesign(p, current.design, current.id),
      ...(withExample ? current.example : {}),
    }));
    onClose();
  };
  const preview = mine
    ? applyDesign({ ...post }, current.design, current.id)
    : example(current);
  return (
    <dialog
      ref={dialog}
      className="gallery"
      aria-labelledby="gallery-title"
      onClose={onClose}
    >
      {open && (
        <>
          <section>
            <h2 id="gallery-title">Templates</h2>
            <button aria-label="Close templates" onClick={onClose}>
              <X />
            </button>
          </section>
          <div className="find">
            <label className="search">
              <Search />
              <input
                type="search"
                aria-label="Search templates"
                placeholder="Search templates"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <div className="chips" role="group" aria-label="Filter by category">
              {filters.map((f) => (
                <button key={f} aria-pressed={f === filter} onClick={() => setFilter(f)}>
                  {f}
                </button>
              ))}
            </div>
          </div>
          <div className="browse">
            <ul className="cards">
              {shown.map((t) => (
                <li key={t.id}>
                  <button
                    className="card"
                    aria-pressed={t.id === current.id}
                    onClick={() => {
                      choose(t.id);
                      rename(null);
                    }}
                  >
                    <Thumb post={example(t)} kit={kit} label="" width={CARD} />
                    <b>{t.name}</b>
                    <small>{t.custom ? "My template" : t.categories.join(", ")}</small>
                  </button>
                  <button
                    className="star"
                    aria-label={`Favourite ${t.name}`}
                    aria-pressed={favourites.includes(t.id)}
                    onClick={() =>
                      setFavourites(
                        favourites.includes(t.id)
                          ? favourites.filter((id) => id !== t.id)
                          : [...favourites, t.id],
                      )
                    }
                  >
                    <Star />
                  </button>
                </li>
              ))}
              {!shown.length && (
                <li className="empty">
                  {filter === "Favourites" && !query
                    ? "Star a template to find it here."
                    : filter === "My templates" && !query
                      ? "Save a style, or duplicate a template, to find it here."
                      : "No template matches. Try another word or category."}
                </li>
              )}
            </ul>
            <div className="detail">
              <Thumb post={preview} kit={kit} label={`${current.name} preview`} width={LARGE} />
              <div>
                <nav aria-label="Preview content">
                  <button className={mine ? "" : "on"} aria-pressed={!mine} onClick={() => showMine(false)}>
                    Example
                  </button>
                  <button className={mine ? "on" : ""} aria-pressed={mine} onClick={() => showMine(true)}>
                    My content
                  </button>
                </nav>
                {renaming === null ? (
                  <h3>{current.name}</h3>
                ) : (
                  <form
                    className="row"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const title = renaming.trim();
                      if (!title) return;
                      if (save(templates.map((t) => (t.id === current.id ? { ...t, name: title } : t)), `Renamed to “${title}”.`))
                        rename(null);
                    }}
                  >
                    <input
                      autoFocus
                      aria-label="Template name"
                      maxLength={40}
                      value={renaming}
                      onChange={(e) => rename(e.target.value)}
                    />
                    <button disabled={!renaming.trim()}>Save name</button>
                  </form>
                )}
                <p>{current.description}</p>
                {mine && !hasContent(preview) && (
                  <p className="hint">Your post has no text that this template shows.</p>
                )}
                <div className="actions">
                  <button className="primary" onClick={() => apply(false)}>
                    Apply to my content
                  </button>
                  <button onClick={() => apply(true)} title="Replaces your text. You can undo this.">
                    Use with example text
                  </button>
                </div>
                <div className="row">
                  <button onClick={() => add(`${current.name} copy`, current.design)}>
                    <Copy />
                    Duplicate
                  </button>
                  {post.template === current.id && (
                    <button
                      onClick={() => {
                        edit((p) => applyDesign(p, current.design, current.id));
                        say("Your post is back to this template's original style.");
                      }}
                    >
                      <RotateCcw />
                      Reset to defaults
                    </button>
                  )}
                  {current.custom && (
                    <>
                      <button onClick={() => rename(current.name)}>
                        <Pencil />
                        Rename
                      </button>
                      <button
                        onClick={() => {
                          if (!confirm(`Delete the template “${current.name}”?`)) return;
                          if (!save(templates.filter((t) => t.id !== current.id), `Deleted “${current.name}”.`)) return;
                          setFavourites(favourites.filter((id) => id !== current.id));
                          if (post.template === current.id)
                            edit((p) => ({ ...p, template: parentId(p) }));
                          choose(parentId(post));
                        }}
                      >
                        <Trash2 />
                        Delete
                      </button>
                    </>
                  )}
                </div>
                <form
                  className="row"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!name.trim()) return;
                    add(name.trim(), designOf(post));
                    setName("");
                  }}
                >
                  <input
                    aria-label="Name for your current style"
                    placeholder="Save my current style as…"
                    maxLength={40}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                  <button disabled={!name.trim()}>
                    <Save />
                    Save style
                  </button>
                </form>
                <p role="status">{status}</p>
              </div>
            </div>
          </div>
        </>
      )}
    </dialog>
  );
}
/** The built-in template a design came from. */
const parentId = (post: Post) =>
  builtIn.find((t) => t.design.kind === post.kind)!.id;
