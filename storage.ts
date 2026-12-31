import { normalizeKit } from "./kit.ts";
import type { Kit } from "./kit.ts";
import { migrateV1, normalizeDesign, normalizePost } from "./normalize.ts";
import { initial, themeDesign, themes } from "./post.ts";
import type { Post, Template } from "./post.ts";

const DRAFT = "nigute-studio-v2",
  // Read once for migration and never written, so the old draft stays intact.
  DRAFT_V1 = "nigute-studio-v1",
  TEMPLATES = "nigute-studio-templates",
  FAVOURITES = "nigute-studio-favourites",
  KIT = "nigute-studio-kit";

function read(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) || "null");
  } catch {
    return null;
  }
}
function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
export function loadDraft(): Post {
  const draft = read(DRAFT);
  if (draft) return normalizePost(draft);
  const old = read(DRAFT_V1);
  return old ? migrateV1(old) : initial;
}
export const saveDraft = (post: Post) => write(DRAFT, post);
export function loadTemplates(): Template[] {
  const list = read(TEMPLATES);
  if (!Array.isArray(list)) return [];
  return list
    .filter((t) => t && typeof t.id === "string" && typeof t.name === "string")
    .map((t) => ({
      id: t.id,
      name: t.name,
      design: normalizeDesign(t.design, themeDesign(themes[0])),
    }));
}
export const saveTemplates = (list: Template[]) => write(TEMPLATES, list);
export function loadFavourites(): string[] {
  const list = read(FAVOURITES);
  return Array.isArray(list) ? list.filter((id) => typeof id === "string") : [];
}
export const saveFavourites = (ids: string[]) => write(FAVOURITES, ids);
export const loadKit = () => normalizeKit(read(KIT));
export const saveKit = (kit: Kit) => write(KIT, kit);
