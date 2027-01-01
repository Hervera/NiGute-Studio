// The brand kit: signatures, logo and guide sizes shared by every post.
import { NIGUTE_LOGO } from "./logo.ts";
import { platformOf, platforms, zoneSize } from "./platforms.ts";
import type { PlatformId, ZoneSizes } from "./platforms.ts";
import type { Post } from "./post.ts";
import { handleIds } from "./social.ts";
import type { Handle } from "./social.ts";

export type Kit = {
  name: string;
  handles: Record<Handle, string>;
  /** Where each account lives. Kept for reference; never drawn. */
  links: Record<Handle, string>;
  /** The NiGute icon or an uploaded picture as a data URL, or empty for none. */
  logo: string;
  zones: ZoneSizes;
};
export const defaultKit: Kit = {
  name: "NiGute",
  handles: {
    instagram: "@nigute.guides",
    tiktok: "@nigute.guides",
    linkedin: "@nigute-guides",
    x: "@nigute_guides",
    website: "nigute.com",
  },
  links: {
    instagram: "https://www.instagram.com/nigute.guides",
    tiktok: "https://www.tiktok.com/@nigute.guides",
    linkedin: "https://www.linkedin.com/showcase/nigute-guides",
    x: "https://x.com/nigute_guides",
    website: "https://www.nigute.com",
  },
  logo: NIGUTE_LOGO,
  zones: {},
};
export const signModes = [
  ["username", "Username only"],
  ["icon-username", "Platform icon + username"],
  ["logo-username", "NiGute logo + username"],
  ["icon", "Platform icon only"],
  ["logo", "NiGute logo only"],
  ["website", "Website only"],
  ["logo-website", "NiGute logo + website"],
  ["icons-website", "Social media icons + website"],
  ["text", "Custom text"],
  ["none", "No signature"],
] as const;
export type SignMode = (typeof signModes)[number][0];

export const usesLogo = (mode: SignMode) => mode.startsWith("logo");
/** Whether a post draws the logo anywhere, if there is one. */
export const needsLogo = (post: Post) =>
  usesLogo(post.signMode) || post.decor.author || post.decor.logo !== "none";
/** Whether the chosen platform changes what a signature shows. */
export const showsPlatform = (mode: SignMode) => mode === "icon" || mode.endsWith("username");
/** The account a post signs with. Your own username can borrow any icon. */
export function accountOf(post: Post): Handle {
  const id = post.signPlatform === "custom" ? post.signIcon : post.signPlatform;
  return id === "auto" ? platformOf(post.platform).handle : id;
}
/** The username for a post: its own, or the saved one for its account. */
export const usernameFor = (post: Post, kit: Kit) =>
  post.signPlatform === "custom" ? post.handle : kit.handles[accountOf(post)];
/** What typing a username changes: the name becomes your own, the icon stays. */
export const ownUsername = (post: Post, handle: string): Partial<Post> => ({
  handle,
  signPlatform: "custom",
  signIcon: post.signPlatform === "custom" ? post.signIcon : post.signPlatform,
});
export function signature(post: Post, kit: Kit) {
  const mode = post.signMode,
    icons: readonly Handle[] =
      mode === "icons-website" ? post.signIcons : mode.startsWith("icon") ? [accountOf(post)] : [];
  return {
    text: mode.endsWith("username")
      ? usernameFor(post, kit)
      : mode.endsWith("website")
        ? kit.handles.website
        : mode === "text"
          ? post.signText
          : "",
    logo: usesLogo(mode) && !!kit.logo,
    icons,
  };
}

export function normalizeKit(value: unknown): Kit {
  const v = (value && typeof value === "object" ? value : {}) as Partial<Kit>,
    text = (s: unknown, fallback: string, most = 80) =>
      typeof s === "string" ? s.slice(0, most) : fallback;
  // Accounts added since the settings were saved get the NiGute defaults.
  const handles = { ...defaultKit.handles },
    links = { ...defaultKit.links };
  for (const key of handleIds) {
    handles[key] = text(v.handles?.[key], handles[key]);
    links[key] = text(v.links?.[key], links[key], 200);
  }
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
    links,
    logo:
      typeof v.logo === "string" && v.logo.startsWith("data:image/png;base64,")
        ? v.logo
        : // Settings older than the links are older than the included logo too, so
          // an empty logo there never meant that it had been removed.
          v.logo === "" && v.links
          ? ""
          : defaultKit.logo,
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
