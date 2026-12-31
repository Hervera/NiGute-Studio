import { normalizeItems, normalizeStats } from "./normalize.ts";
import { noContent } from "./post.ts";
import type { Post } from "./post.ts";
import { hasContent, kindOf, templates } from "./templates.ts";

const textKeys = [
  "title", "intro", "body", "closing", "handle", "category", "author", "source",
  "date", "pageNumber", "before", "after",
] as const;

/** One post of a batch: the current style and format with new content. */
export function batchPost(current: Post, entry: unknown): Post | null {
  if (!entry || typeof entry !== "object" || JSON.stringify(entry).length > 6000)
    return null;
  const v = entry as Record<string, unknown>,
    stats = v.statistics ?? v.stats;
  if (textKeys.some((k) => k in v && typeof v[k] !== "string")) return null;
  if ([v.items, stats].some((list) => list !== undefined && !Array.isArray(list)))
    return null;
  // The original layouts have always needed a body.
  if (current.kind === "classic" && !String(v.body ?? "").trim()) return null;
  const post: Post = {
    ...current,
    ...noContent,
    before: current.before,
    after: current.after,
    ...Object.fromEntries(
      textKeys.filter((k) => k in v).map((k) => [k, v[k]]),
    ),
    items: normalizeItems(v.items),
    statistics: normalizeStats(stats),
  };
  if ("handle" in v) post.autoHandle = false;
  return hasContent(post) ? post : null;
}
/** A sample file that suits the current layout. */
export function batchSample(post: Post) {
  const { example } = templates.find((t) => t.design.kind === post.kind)!,
    fields = Object.keys(kindOf(post).fields) as (keyof typeof example)[];
  const first = Object.fromEntries(
    fields.map((k) => [k, example[k]]).filter(([, v]) => v.length),
  );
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
