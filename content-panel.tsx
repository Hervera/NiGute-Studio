import { useRef } from "react";
import type { ReactNode } from "react";
import {
  ArrowDown,
  ArrowUp,
  Highlighter,
  Italic,
  Plus,
  Underline,
  X,
} from "lucide-react";
import { Toggle } from "./controls.tsx";
import { signModes, usernameFor } from "./kit.ts";
import type { Kit, SignMode } from "./kit.ts";
import { inkColors } from "./measure.ts";
import { platformOf } from "./platforms.ts";
import { MAX_ITEMS, MAX_STATS } from "./post.ts";
import type { Item, ListKind, Post, Stat, StatLayout } from "./post.ts";
import { hiddenFields, kindOf, kinds } from "./templates.ts";
import type { Field } from "./templates.ts";

type Patch = (patch: Partial<Post>, tag?: string) => void;
const categoryLabels = [
  "DID YOU KNOW?",
  "LIFE TIP",
  "QUICK FACT",
  "HOW TO",
  "MONEY TIP",
  "TECH TIP",
  "TODAY'S LESSON",
  "SOMETHING WORTH KNOWING",
];
export const statLayouts: [StatLayout, string][] = [
  ["stack", "Stacked"],
  ["columns", "Two columns"],
  ["single", "One large number"],
  ["compare", "Before and after"],
];
export const listKinds: [ListKind, string][] = [
  ["check", "Checklist"],
  ["bullet", "Bullet points"],
  ["number", "Numbered list"],
];

/** A text area with buttons that wrap the selection in inline formatting. */
function RichText(props: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string, tag?: string) => void;
  notify: (message: string) => void;
}) {
  const { id, label, value, onChange, notify } = props,
    area = useRef<HTMLTextAreaElement>(null);
  function select(from: number, to: number) {
    requestAnimationFrame(() => {
      area.current?.focus();
      area.current?.setSelectionRange(from, to);
    });
  }
  function format(open: string, close: string) {
    const { selectionStart: a, selectionEnd: b } = area.current!;
    if (a === b) {
      notify(`Select a word or phrase in the ${label.toLowerCase()} first.`);
      area.current!.focus();
      return;
    }
    let before = value.slice(0, a),
      after = value.slice(b);
    const words = value.slice(a, b),
      colored = close === "]" && before.match(/\[\w+:$/)?.[0];
    let add = true;
    if (colored && after.startsWith("]")) {
      // Choosing the same colour again removes it; another one replaces it.
      before = before.slice(0, -colored.length);
      after = after.slice(1);
      add = colored !== open;
    } else if (before.endsWith(open) && after.startsWith(close)) {
      before = before.slice(0, -open.length);
      after = after.slice(close.length);
      add = false;
    }
    if (add) {
      before += open;
      after = close + after;
    }
    onChange(before + words + after);
    select(before.length, before.length + words.length);
  }
  return (
    <>
      <section className="tools">
        <label htmlFor={id}>{label}</label>
        <button title="Toggle emphasis" onClick={() => format("*", "*")}>
          <Italic />
          Emphasis
        </button>
        <button title="Toggle highlight" onClick={() => format("==", "==")}>
          <Highlighter />
          Highlight
        </button>
        <button
          title="Toggle hand-drawn underline"
          aria-label="Underline"
          onClick={() => format("__", "__")}
        >
          <Underline />
        </button>
      </section>
      <div className="inks" role="group" aria-label={`${label} word colour`}>
        <small>Colour selected words</small>
        {Object.entries(inkColors).map(([name, color]) => (
          <button
            key={name}
            title={`Colour the selection ${name}`}
            aria-label={`Colour the selection ${name}`}
            style={{ background: color }}
            onClick={() => format(`[${name}:`, "]")}
          />
        ))}
      </div>
      <textarea
        id={id}
        ref={area}
        className={id === "body" ? "" : "short"}
        value={value}
        maxLength={3000}
        onChange={(e) => onChange(e.target.value, id)}
      />
    </>
  );
}

/** Rows that can be added, removed and moved. */
function Rows<T>(props: {
  list: T[];
  noun: string;
  max: number;
  blank: T;
  onChange: (list: T[], tag?: string) => void;
  children: (item: T, set: (patch: Partial<T>, tag?: string) => void, i: number) => ReactNode;
}) {
  const { list, noun, max, blank, onChange, children } = props;
  const move = (i: number, to: number) => {
    const next = [...list];
    next.splice(to, 0, ...next.splice(i, 1));
    onChange(next);
  };
  return (
    <>
      {list.map((item, i) => (
        <div className="entry" key={i} role="group" aria-label={`${noun} ${i + 1}`}>
          {children(
            item,
            (patch, tag) =>
              onChange(
                list.map((x, n) => (n === i ? { ...x, ...patch } : x)),
                tag && noun + i + tag,
              ),
            i,
          )}
          <span className="moves">
            <button aria-label={`Move ${noun} ${i + 1} up`} disabled={!i} onClick={() => move(i, i - 1)}>
              <ArrowUp />
            </button>
            <button
              aria-label={`Move ${noun} ${i + 1} down`}
              disabled={i === list.length - 1}
              onClick={() => move(i, i + 1)}
            >
              <ArrowDown />
            </button>
            <button
              aria-label={`Remove ${noun} ${i + 1}`}
              onClick={() => onChange(list.filter((_, n) => n !== i))}
            >
              <X />
            </button>
          </span>
        </div>
      ))}
      <button
        className="add"
        disabled={list.length >= max}
        onClick={() => onChange([...list, blank])}
      >
        <Plus />
        Add {noun}
      </button>
    </>
  );
}
function Choice<T extends string>(props: {
  label: string;
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (value: T) => void;
}) {
  return (
    <label>
      {props.label}
      <select
        aria-label={props.label}
        value={props.value}
        onChange={(e) => props.onChange(e.target.value as T)}
      >
        {props.options.map(([value, name]) => (
          <option key={value} value={value}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}
export { Choice };

function Items({ post, edit, label }: { post: Post; edit: Patch; label: string }) {
  return (
    <fieldset>
      <legend>{label}</legend>
      <Choice
        label="List style"
        value={post.list.kind}
        options={listKinds}
        onChange={(kind) => edit({ list: { ...post.list, kind } })}
      />
      <Rows<Item>
        list={post.items}
        noun="item"
        max={MAX_ITEMS}
        blank={{ text: "", done: true }}
        onChange={(items, tag) => edit({ items }, tag)}
      >
        {(item, set, i) => (
          <>
            {post.list.kind === "check" && (
              <input
                type="checkbox"
                aria-label={`Item ${i + 1} ticked`}
                checked={item.done}
                onChange={(e) => set({ done: e.target.checked })}
              />
            )}
            <input
              aria-label={`Item ${i + 1}`}
              value={item.text}
              maxLength={300}
              onChange={(e) => set({ text: e.target.value }, "text")}
            />
          </>
        )}
      </Rows>
    </fieldset>
  );
}
const statFields: [keyof Stat, string, string][] = [
  ["prefix", "Prefix", "$"],
  ["value", "Value", "1,825"],
  ["suffix", "Suffix", "%"],
  ["label", "Label", "Every year"],
  ["detail", "Explanation (optional)", ""],
];
function Statistics({ post, edit, label }: { post: Post; edit: Patch; label: string }) {
  const { layout } = post.stats,
    room = layout === "single" ? 1 : layout === "compare" ? 2 : MAX_STATS;
  return (
    <fieldset>
      <legend>{label}</legend>
      <Choice
        label="Arrangement"
        value={layout}
        options={statLayouts}
        onChange={(layout) => edit({ stats: { ...post.stats, layout } })}
      />
      {layout === "compare" && (
        <div className="pair">
          {(["before", "after"] as const).map((key, i) => (
            <label key={key}>
              {i ? "Second caption" : "First caption"}
              <input
                value={post[key]}
                maxLength={40}
                onChange={(e) => edit({ [key]: e.target.value }, key)}
              />
            </label>
          ))}
        </div>
      )}
      {post.statistics.length > room && (
        <small>
          This arrangement shows the first {room === 1 ? "statistic" : "two"}. The others
          are kept.
        </small>
      )}
      <Rows<Stat>
        list={post.statistics}
        noun="statistic"
        max={MAX_STATS}
        blank={{ prefix: "", value: "", suffix: "", label: "", detail: "" }}
        onChange={(statistics, tag) => edit({ statistics }, tag)}
      >
        {(stat, set, i) => (
          <div className="stat">
            {statFields.map(([key, name, hint]) => (
              <label key={key} className={key}>
                {name}
                <input
                  aria-label={`Statistic ${i + 1} ${key}`}
                  placeholder={hint}
                  value={stat[key]}
                  maxLength={key === "detail" ? 200 : key === "label" ? 80 : 16}
                  onChange={(e) => set({ [key]: e.target.value }, key)}
                />
              </label>
            ))}
          </div>
        )}
      </Rows>
    </fieldset>
  );
}

function Signature({ post, edit, kit }: { post: Post; edit: Patch; kit: Kit }) {
  const mode = post.signMode,
    named = mode.endsWith("username") || post.decor.author;
  return (
    <fieldset>
      <legend>Signature</legend>
      <Choice<SignMode>
        label="Show"
        value={mode}
        options={signModes}
        onChange={(signMode) => edit({ signMode })}
      />
      {named && (
        <>
          <label>
            Username
            <input
              value={usernameFor(post, kit)}
              maxLength={200}
              onChange={(e) => edit({ handle: e.target.value, autoHandle: false }, "handle")}
            />
          </label>
          <Toggle
            label={`Use the saved one for each platform (now ${kit.handles[platformOf(post.platform).handle] || "empty"})`}
            value={post.autoHandle}
            onChange={(autoHandle) =>
              edit({ autoHandle, handle: usernameFor(post, kit) })
            }
          />
        </>
      )}
      {mode.startsWith("logo") && !kit.logo && (
        <small>
          No logo yet, so none is drawn. Add yours under Style, Brand and signatures.
        </small>
      )}
    </fieldset>
  );
}

const fieldNames = Object.assign({}, ...Object.values(kinds).map((k) => k.fields)) as Record<Field, string>;
export function ContentPanel(props: {
  post: Post;
  edit: Patch;
  kit: Kit;
  notify: (message: string) => void;
}) {
  const { post, edit, kit, notify } = props,
    { fields, words } = kindOf(post),
    hidden = hiddenFields(post);
  const count = words
    ? (post.title + " " + post.body).split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length
    : 0;
  return (
    <>
      {(Object.entries(fields) as [Field, string][]).map(([key, label]) => {
        if (key === "items") return <Items key={key} {...{ post, edit, label }} />;
        if (key === "statistics") return <Statistics key={key} {...{ post, edit, label }} />;
        if (key === "body" || (key === "title" && post.kind !== "classic"))
          return (
            <RichText
              key={key}
              id={key}
              label={label}
              value={post[key]}
              notify={notify}
              onChange={(value, tag) => edit({ [key]: value }, tag)}
            />
          );
        return (
          <label key={key}>
            {label}
            <input
              value={post[key]}
              maxLength={200}
              list={key === "category" ? "categories" : undefined}
              onChange={(e) => edit({ [key]: e.target.value }, key)}
            />
          </label>
        );
      })}
      <datalist id="categories">
        {categoryLabels.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>
      {words && count > words[1] && (
        <small className="hint">
          {count} words. This template reads best with {words[0]}–{words[1]}.
        </small>
      )}
      <Signature {...{ post, edit, kit }} />
      {hidden.length > 0 && (
        <small className="hint" role="note">
          Kept but not shown in this template:{" "}
          {hidden.map((k) => fieldNames[k].replace(" (optional)", "").toLowerCase()).join(", ")}.
        </small>
      )}
    </>
  );
}
