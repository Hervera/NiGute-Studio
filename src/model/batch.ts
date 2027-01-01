// Batch files: checked first, so nothing in them is dropped without a word.
import { shownStats, statRoom, valueOf } from "./content.ts";
import { ownUsername } from "./kit.ts";
import { hasWords } from "../canvas/measure.ts";
import { normalizeItems, normalizeStats } from "./normalize.ts";
import { MAX_ITEMS, MAX_STATS, noContent } from "./post.ts";
import type { Post, StatLayout } from "./post.ts";
import { hasContent, hiddenFields, kindOf, templates } from "./templates.ts";

const textKeys = [
  "title", "intro", "body", "closing", "handle", "category", "author", "source",
  "date", "pageNumber", "before", "after",
] as const;
const MAX_LENGTH = 6000;
type Loose = Record<string, unknown>;
const NO_WORDS = "has only formatting marks and no words to show";
/** Blank text means "none"; marks alone would vanish without a word. */
const onlyMarks = (text: string) => !!text.trim() && !hasWords(text);
const isObject = (v: unknown): v is Loose => !!v && typeof v === "object" && !Array.isArray(v);
const extraKey = (v: Loose, known: readonly string[]) => Object.keys(v).find((k) => !known.includes(k));

function itemProblem(item: unknown): string {
  if (typeof item === "string") return onlyMarks(item) ? NO_WORDS : item.trim() ? "" : "is empty";
  if (!isObject(item)) return 'must be text, or an object such as {"text": "Rest", "done": true}';
  const extra = extraKey(item, ["text", "done"]);
  if (extra !== undefined) return `has an unknown field "${extra}"`;
  if (typeof item.text !== "string" || !item.text.trim()) return 'needs "text"';
  if (onlyMarks(item.text)) return NO_WORDS;
  return item.done === undefined || typeof item.done === "boolean" ? "" : 'needs "done" to be true or false';
}
const statKeys = ["prefix", "value", "suffix", "label", "detail"] as const;
function statProblem(stat: unknown): string {
  if (!isObject(stat)) return 'must be an object such as {"value": "35", "label": "Every week"}';
  const extra = extraKey(stat, statKeys);
  if (extra !== undefined) return `has an unknown field "${extra}"`;
  const wrong = statKeys.find((k) => k in stat && !["string", "number"].includes(typeof stat[k]));
  if (wrong) return `needs "${wrong}" to be text or a number`;
  const [filled] = normalizeStats([stat]),
    // Emphasis may open in the prefix and close in the suffix.
    parts = [valueOf(filled), filled.label, filled.detail];
  if (parts.some(onlyMarks)) return NO_WORDS;
  return parts.some((text) => text.trim()) ? "" : "is empty";
}
const roomNames: Record<StatLayout, string> = {
  stack: "the stacked arrangement", columns: "the two-column arrangement",
  single: "one large number", compare: "a before and after comparison",
};
/** What is wrong with one entry of a batch file, naming the field, or "". */
export function batchProblem(current: Post, entry: unknown): string {
  if (!isObject(entry)) return "must be an object with text fields.";
  if (JSON.stringify(entry).length > MAX_LENGTH) return `is longer than ${MAX_LENGTH} characters.`;
  const wrong = textKeys.find((k) => k in entry && typeof entry[k] !== "string");
  if (wrong) return `${wrong} must be text.`;
  const wordless = textKeys.find((k) => k in entry && onlyMarks(entry[k] as string));
  if (wordless) return `${wordless} ${NO_WORDS}.`;
  if (entry.stats !== undefined && entry.statistics !== undefined)
    return "statistics and stats are the same field. Use one of them.";
  const statsName = entry.stats !== undefined ? "stats (statistics)" : "statistics",
    { layout } = current.stats,
    arranged = "statistics" in kindOf(current).fields,
    lists = [
      ["items", entry.items, MAX_ITEMS, "a list", itemProblem],
      [
        statsName,
        // An explicit null is a mistake to report, not an absent list.
        entry.statistics !== undefined ? entry.statistics : entry.stats,
        arranged ? statRoom[layout] : MAX_STATS,
        arranged ? roomNames[layout] : "a post",
        statProblem,
      ],
    ] as const;
  for (const [name, list, most, holder, check] of lists) {
    if (list === undefined) continue;
    if (!Array.isArray(list)) return `${name} must be a list in square brackets.`;
    if (list.length > most) return `${name} has ${list.length} entries, but ${holder} holds at most ${most}.`;
    for (const [i, one] of list.entries()) {
      const problem = check(one);
      if (problem) return `${name}, number ${i + 1} ${problem}.`;
    }
  }
  // The original layouts have always needed a body.
  if (current.kind === "classic" && !hasWords(String(entry.body ?? ""))) return "body is missing.";
  return hasContent(build(current, entry)) ? "" : "has no text that this template shows.";
}
function build(current: Post, v: Loose): Post {
  return {
    ...current,
    ...("handle" in v ? ownUsername(current, v.handle as string) : {}),
    ...noContent,
    before: current.before,
    after: current.after,
    ...Object.fromEntries(
      textKeys.filter((k) => k in v && k !== "handle").map((k) => [k, v[k]]),
    ),
    items: normalizeItems(v.items),
    statistics: normalizeStats(v.statistics ?? v.stats),
  };
}
/** One post of a batch: the current style and format with new content. */
export const batchPost = (current: Post, entry: unknown): Post | null =>
  batchProblem(current, entry) ? null : build(current, entry as Loose);
/** Fields of a sound entry that the current template and layout do not draw. */
export function batchUnused(current: Post, entry: unknown): string[] {
  const v = entry as Loose,
    post = build(current, v),
    captions =
      "statistics" in kindOf(post).fields && post.stats.layout === "compare" && shownStats(post).length === 2;
  return [
    ...Object.keys(v).filter((k) => ![...textKeys, "items", "statistics", "stats"].includes(k)),
    ...hiddenFields(post),
    ...(["before", "after"] as const).filter((k) => k in v && hasWords(post[k]) && !captions),
  ];
}
/** Explains how to show the captions of a comparison. */
export const captionHint = (unused: string[]) =>
  unused.includes("before") || unused.includes("after")
    ? " Before and after labels need the Numbers template, the before and after arrangement and two statistics."
    : "";
/** A sample file that suits the current layout and arrangement. */
export function batchSample(post: Post) {
  const { example } = templates.find((t) => t.design.kind === post.kind)!,
    fields = Object.keys(kindOf(post).fields) as (keyof typeof example)[];
  const { layout } = post.stats,
    first = Object.fromEntries(
      fields
        .map((k) => [k, k === "statistics" ? example[k].slice(0, statRoom[layout]) : example[k]] as const)
        .filter(([, v]) => v.length),
    );
  if (post.kind === "numbers" && layout === "compare")
    Object.assign(first, { before: post.before, after: post.after });
  return post.kind === "classic"
    ? [
        first,
        {
          title: "Small expenses add up.",
          body: "$5 a day is *$1,825* a year.\n\n$10 a day is *$3,650* a year.",
          closing: "Which habit is worth keeping?",
        },
      ]
    : [first];
}
