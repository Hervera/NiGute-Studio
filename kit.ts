// The brand kit: signatures, logo and guide sizes shared by every post.
import { platformOf, platforms, zoneSize } from "./platforms.ts";
import type { Handle, PlatformId, ZoneSizes } from "./platforms.ts";
import type { Post } from "./post.ts";

export type Kit = {
  name: string;
  handles: Record<Handle, string>;
  /** An uploaded picture as a data URL, or empty. */
  logo: string;
  zones: ZoneSizes;
};
export const defaultKit: Kit = {
  name: "NiGute",
  handles: {
    instagram: "@nigute.guides",
    tiktok: "@nigute.guides",
    linkedin: "@nigute-guides",
    website: "nigute.com",
  },
  logo: "",
  zones: {},
};
export const signModes = [
  ["username", "Username"],
  ["website", "Website"],
  ["logo", "Logo"],
  ["logo-username", "Logo and username"],
  ["logo-website", "Logo and website"],
  ["none", "No signature"],
] as const;
export type SignMode = (typeof signModes)[number][0];

const usesLogo = (mode: SignMode) => mode.startsWith("logo");
/** The username for a post: its own, or the saved one for its platform. */
export const usernameFor = (post: Post, kit: Kit) =>
  post.autoHandle ? kit.handles[platformOf(post.platform).handle] : post.handle;
export function signature(post: Post, kit: Kit) {
  const mode = post.signMode;
  return {
    text: mode.endsWith("username")
      ? usernameFor(post, kit)
      : mode.endsWith("website")
        ? kit.handles.website
        : "",
    logo: usesLogo(mode) && !!kit.logo,
  };
}

export function normalizeKit(value: unknown): Kit {
  const v = (value && typeof value === "object" ? value : {}) as Partial<Kit>,
    text = (s: unknown, fallback: string) =>
      typeof s === "string" ? s.slice(0, 80) : fallback;
  const handles = { ...defaultKit.handles };
  for (const key of Object.keys(handles) as Handle[])
    handles[key] = text(v.handles?.[key], handles[key]);
  const zones: ZoneSizes = {};
  for (const p of platforms)
    for (const z of p.zones) {
      const size = v.zones?.[p.id]?.[z.id];
      if (typeof size === "number" && size >= zoneSize[0] && size <= zoneSize[1])
        (zones[p.id] ??= {})[z.id] = size;
    }
  return {
    name: text(v.name, defaultKit.name),
    handles,
    logo:
      typeof v.logo === "string" && v.logo.startsWith("data:image/png;base64,")
        ? v.logo
        : "",
    zones,
  };
}
export const setZone = (kit: Kit, id: PlatformId, zone: string, size: number): Kit => ({
  ...kit,
  zones: { ...kit.zones, [id]: { ...kit.zones[id], [zone]: size } },
});

// Decoded logos, so drawing itself never has to wait.
const decoded = new Map<string, HTMLImageElement>();
export const logoImage = (kit: Kit) => decoded.get(kit.logo);
export const logoReady = (kit: Kit) => !kit.logo || decoded.has(kit.logo);
export async function loadLogo(kit: Kit) {
  if (logoReady(kit)) return;
  const image = new Image();
  image.src = kit.logo;
  await image.decode();
  decoded.set(kit.logo, image);
}
/** Reads any picture the browser can open and keeps a small PNG copy. */
export async function readLogo(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const w = image.naturalWidth || 512,
      h = image.naturalHeight || 512,
      // SVGs may report a tiny size but stay sharp when enlarged.
      k = /svg/.test(file.type) ? 512 / Math.max(w, h) : Math.min(1, 512 / Math.max(w, h));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w * k));
    c.height = Math.max(1, Math.round(h * k));
    c.getContext("2d")!.drawImage(image, 0, 0, c.width, c.height);
    return c.toDataURL("image/png");
  } finally {
    URL.revokeObjectURL(url);
  }
}
