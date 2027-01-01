// One file with everything a browser keeps for the studio. Browsers store data
// separately for each address, so this is how work moves from NiGute.html to the
// web application, or from one computer to another.
import { normalizeKit } from "../model/kit.ts";
import type { Kit } from "../model/kit.ts";
import { normalizePost, normalizeTemplate } from "../model/normalize.ts";
import type { Post, Template } from "../model/post.ts";

export type StudioData = { draft: Post; templates: Template[]; favourites: string[]; kit: Kit };
const APP = "nigute-studio",
  /** Raise this when older versions of the app could no longer read the file. */
  VERSION = 1;

const clean = (data: StudioData): StudioData => ({
  draft: normalizePost(data.draft),
  templates: data.templates.map(normalizeTemplate),
  favourites: [...data.favourites],
  kit: normalizeKit(data.kit),
});
export const packData = (data: StudioData, now = new Date()) =>
  JSON.stringify({ app: APP, version: VERSION, exported: now.toISOString(), data: clean(data) }, null, 2);

type Loose = Record<string, unknown>;
const isObject = (v: unknown): v is Loose => !!v && typeof v === "object" && !Array.isArray(v);
/**
 * Where the app would have to change or drop something from the file. Settings a
 * file does not have are fine: an older version may not have known them.
 */
function rejected(given: unknown, kept: unknown, path: string): string[] {
  if (Array.isArray(given) && Array.isArray(kept))
    return given.length === kept.length
      ? given.flatMap((v, i) => rejected(v, kept[i], `${path}[${i + 1}]`))
      : [path];
  if (isObject(given) && isObject(kept))
    return Object.keys(given).flatMap((key) =>
      Object.hasOwn(kept, key) ? rejected(given[key], kept[key], `${path}.${key}`) : [`${path}.${key}`],
    );
  return given === kept ? [] : [path];
}
/** Fields whose default is example content or NiGute's own details, so never filled in. */
function missing(value: unknown, keys: string[], path: string): string[] {
  return isObject(value)
    ? keys.filter((key) => !Object.hasOwn(value, key)).map((key) => `${path}.${key}`)
    : [path];
}
const needed = {
  draft: ["title", "body", "closing", "handle", "signPlatform", "platform", "width", "height", "template", "kind", "styles"],
  design: ["kind", "styles"],
  kit: ["name", "handles", "links", "logo"],
};

/** Reads an exported file. Throws, naming what is wrong, unless all of it is usable. */
export function unpackData(text: string): { data: StudioData; exported: string } {
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    throw Error("This file is not valid JSON. Choose the file that Export Studio Data saved.");
  }
  if (!isObject(file) || file.app !== APP || !isObject(file.data))
    throw Error("This is not a NiGute Studio data file. Choose the file that Export Studio Data saved.");
  if (typeof file.version !== "number" || !Number.isInteger(file.version) || file.version < 1)
    throw Error("This file does not say which version it is.");
  if (file.version > VERSION)
    throw Error("This file comes from a newer version of NiGute Studio. Update this one first.");
  const { draft, templates, favourites, kit } = file.data;
  const problems = [
    ...missing(draft, needed.draft, "draft"),
    ...missing(kit, needed.kit, "kit"),
    ...(isObject(kit) ? missing(kit.handles, Object.keys(normalizeKit({}).handles), "kit.handles") : []),
  ];
  if (!Array.isArray(templates)) problems.push("templates");
  else {
    templates.forEach((t, i) => {
      const path = `templates[${i + 1}]`;
      if (!isObject(t) || typeof t.id !== "string" || !t.id || typeof t.name !== "string") problems.push(path);
      else problems.push(...missing(t.design, needed.design, `${path}.design`));
    });
    if (!problems.length && new Set(templates.map((t) => t.id)).size < templates.length)
      problems.push("templates (two have the same id)");
  }
  if (!Array.isArray(favourites) || !favourites.every((id) => typeof id === "string")) problems.push("favourites");
  if (!problems.length) {
    const given = { draft, templates, favourites, kit } as StudioData,
      data = clean(given);
    for (const key of ["draft", "templates", "favourites", "kit"] as const)
      problems.push(...rejected(given[key], data[key], key));
    if (!problems.length) return { data, exported: typeof file.exported === "string" ? file.exported : "" };
  }
  throw Error(
    [
      "Nothing was imported. These parts of the file are missing or not valid:",
      ...problems.slice(0, 6),
      ...(problems.length > 6 ? [`And ${problems.length - 6} more.`] : []),
    ].join("\n"),
  );
}
