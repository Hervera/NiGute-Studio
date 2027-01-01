import { normalizeKit } from "../model/kit.ts";
import type { Kit } from "../model/kit.ts";
import { migrateV1, normalizePost, normalizeTemplate } from "../model/normalize.ts";
import { initial } from "../model/post.ts";
import type { Post, Template } from "../model/post.ts";
import type { StudioData } from "./studio-data.ts";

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
    .map(normalizeTemplate);
}
export const saveTemplates = (list: Template[]) => write(TEMPLATES, list);
export function loadFavourites(): string[] {
  const list = read(FAVOURITES);
  return Array.isArray(list) ? list.filter((id) => typeof id === "string") : [];
}
export const saveFavourites = (ids: string[]) => write(FAVOURITES, ids);
export const loadKit = () => normalizeKit(read(KIT));
export const saveKit = (kit: Kit) => write(KIT, kit);
/** Replaces everything that is stored, or, if it does not all fit, nothing. */
export function storeAll(data: StudioData): boolean {
  const next = [
    [DRAFT, data.draft],
    [TEMPLATES, data.templates],
    [FAVOURITES, data.favourites],
    [KIT, data.kit],
  ] as const;
  let before: (string | null)[];
  try {
    before = next.map(([key]) => localStorage.getItem(key));
  } catch {
    return false;
  }
  if (next.every(([key, value]) => write(key, value))) return true;
  try {
    // Cleared first, so that putting the old values back cannot run out of room.
    for (const [key] of next) localStorage.removeItem(key);
    next.forEach(([key], i) => before[i] !== null && localStorage.setItem(key, before[i]!));
  } catch {
    // Storage is not available at all, so there was nothing to put back.
  }
  return false;
}
