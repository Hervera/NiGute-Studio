// Which text a post draws in which style. Layout and font loading share it.
import { signature, usernameFor } from "./kit.ts";
import type { Kit } from "./kit.ts";
import type { Post, SectionKey, SectionStyle, Stat, StatLayout } from "./post.ts";
import { kindOf } from "./templates.ts";

export const valueOf = (s: Stat) => s.prefix + s.value + s.suffix;
/** How many statistics each arrangement shows. */
export const statRoom: Record<StatLayout, number> = { stack: 4, columns: 4, single: 1, compare: 2 };
export const shownStats = (post: Post) =>
  post.statistics
    .filter((s) => (valueOf(s) + s.label + s.detail).trim())
    .slice(0, statRoom[post.stats.layout]);
export const shownItems = (post: Post) => post.items.filter((i) => i.text.trim());

/** Captions above a comparison, set in a stronger form of the detail style. */
export const captionStyle: Partial<SectionStyle> = { uppercase: true, weight: 700 };

/** Style changes are listed too, or their font would never be loaded. */
export type Drawn = { key: SectionKey; text: string; style?: Partial<SectionStyle> };
export function drawnText(post: Post, kit: Kit): Drawn[] {
  const out: Drawn[] = [],
    add = (key: SectionKey, text: string, style?: Partial<SectionStyle>) => {
      if (text.trim()) out.push({ key, text, style });
    };
  for (const slot of kindOf(post).flow)
    switch (slot) {
      case "items":
        shownItems(post).forEach((item, i) => {
          add("items", item.text);
          if (post.list.kind === "number") add("items", `${i + 1}.`);
        });
        break;
      case "stats":
        for (const s of shownStats(post)) {
          add("value", valueOf(s));
          add("label", s.label);
          add("detail", s.detail);
        }
        if (post.stats.layout === "compare") add("detail", post.before + post.after, captionStyle);
        break;
      case "author":
        if (post.author.trim()) add("author", "— " + post.author);
        break;
      case "note":
        add("note", post.source);
        break;
      case "date":
        add("note", post.date + post.pageNumber);
        break;
      case "byline":
        if (post.decor.author) {
          add("author", kit.name);
          add("handle", usernameFor(post, kit));
        }
        break;
      case "quote":
        if (post.decor.quote) add("title", "\u201C");
        break;
      case "handle":
        add("handle", signature(post, kit).text);
        break;
      case "icon":
      case "separator":
        break;
      default:
        add(slot, post[slot]);
    }
  return out;
}
