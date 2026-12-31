// Output formats, and rough guides to where each app covers the picture.
export type Handle = "instagram" | "tiktok" | "linkedin" | "website";
export type PlatformId =
  | "instagram-portrait"
  | "instagram-square"
  | "instagram-story"
  | "tiktok"
  | "linkedin-portrait"
  | "linkedin-square"
  | "facebook-portrait"
  | "custom";
export type Edge = "top" | "right" | "bottom";
/** Zones on the same edge stack inwards, in order. Sizes are in pixels. */
export type Zone = { id: string; label: string; edge: Edge; size: number };
export type Platform = {
  id: PlatformId;
  name: string;
  width: number;
  height: number;
  /** Which signature the platform uses. */
  handle: Handle;
  zones: Zone[];
};
export const platforms: Platform[] = [
  {
    id: "instagram-portrait",
    name: "Instagram Portrait",
    width: 1080,
    height: 1350,
    handle: "instagram",
    zones: [],
  },
  {
    id: "instagram-square",
    name: "Instagram Square",
    width: 1080,
    height: 1080,
    handle: "instagram",
    zones: [],
  },
  {
    id: "instagram-story",
    name: "Instagram Story",
    width: 1080,
    height: 1920,
    handle: "instagram",
    zones: [
      { id: "profile", label: "Profile area", edge: "top", size: 250 },
      { id: "reply", label: "Reply and interactions", edge: "bottom", size: 340 },
    ],
  },
  {
    id: "tiktok",
    name: "TikTok Photo",
    width: 1080,
    height: 1920,
    handle: "tiktok",
    zones: [
      { id: "navigation", label: "Top navigation", edge: "top", size: 160 },
      { id: "buttons", label: "Interaction buttons", edge: "right", size: 140 },
      { id: "caption", label: "Caption", edge: "bottom", size: 240 },
      { id: "username", label: "Username and description", edge: "bottom", size: 160 },
    ],
  },
  {
    id: "linkedin-portrait",
    name: "LinkedIn Portrait",
    width: 1080,
    height: 1350,
    handle: "linkedin",
    zones: [],
  },
  {
    id: "linkedin-square",
    name: "LinkedIn Square",
    width: 1080,
    height: 1080,
    handle: "linkedin",
    zones: [],
  },
  {
    id: "facebook-portrait",
    name: "Facebook Portrait",
    width: 1080,
    height: 1350,
    handle: "website",
    zones: [],
  },
  {
    id: "custom",
    name: "Custom size",
    width: 1080,
    height: 1350,
    handle: "website",
    zones: [],
  },
];
export const platformIds = platforms.map((p) => p.id);
export const platformOf = (id: PlatformId) => platforms.find((p) => p.id === id)!;
export const customSize = [400, 2400] as const;
export const zoneSize = [0, 700] as const;

/** The user's own zone sizes, by platform and zone. */
export type ZoneSizes = Partial<Record<PlatformId, Record<string, number>>>;
export const zonesOf = (id: PlatformId, sizes: ZoneSizes): Zone[] =>
  platformOf(id).zones.map((z) => ({ ...z, size: sizes[id]?.[z.id] ?? z.size }));
export type Insets = { top: number; right: number; bottom: number };
export function safeInsets(id: PlatformId, sizes: ZoneSizes): Insets {
  const insets = { top: 0, right: 0, bottom: 0 };
  for (const z of zonesOf(id, sizes)) insets[z.edge] += z.size;
  return insets;
}
/** Zones as rectangles for the editor overlay. */
export function zoneBoxes(id: PlatformId, sizes: ZoneSizes) {
  const { width, height } = platformOf(id),
    all = safeInsets(id, sizes),
    used = { top: 0, right: 0, bottom: 0 };
  return zonesOf(id, sizes).map((z) => {
    const from = used[z.edge];
    used[z.edge] += z.size;
    const box =
      z.edge === "right"
        ? {
            x: width - used.right,
            y: all.top,
            width: z.size,
            height: Math.max(0, height - all.top - all.bottom),
          }
        : {
            x: 0,
            y: z.edge === "top" ? from : height - used.bottom,
            width,
            height: z.size,
          };
    return { ...z, ...box };
  });
}
