// Social accounts, their icons, and how a signature shows them.

export const networks = ["instagram", "tiktok", "linkedin", "x"] as const;
export type Network = (typeof networks)[number];
/** Anything with a saved account: a network, or the website. */
export type Handle = Network | "website";
export const handleIds: readonly Handle[] = [...networks, "website"];

type Social = {
  name: string;
  /** The owner's solid colour, if it supplies one besides black and white. */
  color?: string;
  /** Whether a custom colour applies. See icons/README.md for each owner's rules. */
  tint: boolean;
  /** An SVG path, from the files in icons/, and the square it fills. */
  path: string;
  box: readonly [x: number, y: number, size: number];
};
export const socials: Record<Handle, Social> = {
  instagram: {
    name: "Instagram",
    // Meta supplies a gradient, a black and a white glyph. Parts of the gradient
    // are lost on every background here, so one of the other two is used.
    box: [2.496, 2.503, 999.997],
    tint: true,
    path: "M295.42,6c-53.2,2.51-89.53,11-121.29,23.48-32.87,12.81-60.73,30-88.45,57.82S40.89,143,28.17,175.92c-12.31,31.83-20.65,68.19-23,121.42S2.3,367.68,2.56,503.46,3.42,656.26,6,709.6c2.54,53.19,11,89.51,23.48,121.28,12.83,32.87,30,60.72,57.83,88.45S143,964.09,176,976.83c31.8,12.29,68.17,20.67,121.39,23s70.35,2.87,206.09,2.61,152.83-.86,206.16-3.39S799.1,988,830.88,975.58c32.87-12.86,60.74-30,88.45-57.84S964.1,862,976.81,829.06c12.32-31.8,20.69-68.17,23-121.35,2.33-53.37,2.88-70.41,2.62-206.17s-.87-152.78-3.4-206.1-11-89.53-23.47-121.32c-12.85-32.87-30-60.7-57.82-88.45S862,40.87,829.07,28.19c-31.82-12.31-68.17-20.7-121.39-23S637.33,2.3,501.54,2.56,348.75,3.4,295.42,6m5.84,903.88c-48.75-2.12-75.22-10.22-92.86-17-23.36-9-40-19.88-57.58-37.29s-28.38-34.11-37.5-57.42c-6.85-17.64-15.1-44.08-17.38-92.83-2.48-52.69-3-68.51-3.29-202s.22-149.29,2.53-202c2.08-48.71,10.23-75.21,17-92.84,9-23.39,19.84-40,37.29-57.57s34.1-28.39,57.43-37.51c17.62-6.88,44.06-15.06,92.79-17.38,52.73-2.5,68.53-3,202-3.29s149.31.21,202.06,2.53c48.71,2.12,75.22,10.19,92.83,17,23.37,9,40,19.81,57.57,37.29s28.4,34.07,37.52,57.45c6.89,17.57,15.07,44,17.37,92.76,2.51,52.73,3.08,68.54,3.32,202s-.23,149.31-2.54,202c-2.13,48.75-10.21,75.23-17,92.89-9,23.35-19.85,40-37.31,57.56s-34.09,28.38-57.43,37.5c-17.6,6.87-44.07,15.07-92.76,17.39-52.73,2.48-68.53,3-202.05,3.29s-149.27-.25-202-2.53m407.6-674.61a60,60,0,1,0,59.88-60.1,60,60,0,0,0-59.88,60.1M245.77,503c.28,141.8,115.44,256.49,257.21,256.22S759.52,643.8,759.25,502,643.79,245.48,502,245.76,245.5,361.22,245.77,503m90.06-.18a166.67,166.67,0,1,1,167,166.34,166.65,166.65,0,0,1-167-166.34",
  },
  tiktok: {
    name: "TikTok",
    box: [15.267, 12.031, 17.781],
    tint: false,
    path: "M25.5172 25.0575C25.4647 26.4295 24.3093 27.5306 22.8929 27.5306C22.5691 27.5306 22.2591 27.4729 21.9727 27.3675C22.2591 27.4729 22.5692 27.5306 22.893 27.5306C24.3094 27.5306 25.4648 26.4295 25.5174 25.0576L25.5224 12.8063H27.8124C28.0331 13.971 28.7405 14.9704 29.7205 15.5948C29.7208 15.5952 29.7212 15.5956 29.7215 15.596C30.4037 16.0305 31.2171 16.284 32.0903 16.284V16.9645C32.0903 16.9645 32.0903 16.9645 32.0904 16.9646V19.3405C30.4684 19.3405 28.9654 18.8334 27.7386 17.9728V24.1852C27.7386 27.2878 25.1559 29.8119 21.9812 29.8119C20.7545 29.8119 19.6169 29.4338 18.6818 28.7921C18.6813 28.7916 18.6808 28.791 18.6802 28.7905C17.1964 27.7717 16.224 26.0876 16.224 24.1846C16.224 21.0821 18.8067 18.5579 21.9814 18.5579C22.2448 18.5579 22.503 18.5791 22.7572 18.6128V19.337C19.861 19.4031 17.4865 21.5682 17.1713 24.3333C17.4868 21.5685 19.8611 19.4037 22.7571 19.3376V21.7342C22.5115 21.6591 22.2519 21.6154 21.9812 21.6154C20.5314 21.6154 19.3519 22.7683 19.3519 24.1852C19.3519 25.1719 19.9247 26.0292 20.7616 26.4596C20.7616 26.4597 20.7616 26.4597 20.7616 26.4597C21.1265 26.6474 21.541 26.7549 21.9811 26.7549C23.3975 26.7549 24.5529 25.6538 24.6055 24.2819L24.6105 12.0305H27.7385C27.7385 12.2955 27.7646 12.5545 27.8123 12.8063H25.5223L25.5172 25.0575Z",
  },
  linkedin: {
    name: "LinkedIn",
    box: [0, 0, 24],
    color: "#0A66C2",
    tint: false,
    path: "M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z",
  },
  x: {
    name: "X",
    box: [0, 0, 24],
    tint: false,
    path: "M14.234 10.162 22.977 0h-2.072l-7.591 8.824L7.251 0H.258l9.168 13.343L.258 24H2.33l8.016-9.318L16.749 24h6.993zm-2.837 3.299-.929-1.329L3.076 1.56h3.182l5.965 8.532.929 1.329 7.754 11.09h-3.182z",
  },
  website: {
    name: "Website",
    box: [0, 0, 24],
    tint: true,
    // A plain globe, drawn as an outline.
    path: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M2 12h20M12 2a15 15 0 0 1 0 20 15 15 0 0 1 0-20",
  },
};
/** The globe is not a brand mark: it is stroked, and matches the text. */
export const isBrand = (id: Handle) => id !== "website";

export const signPlatforms = ["auto", ...handleIds, "custom"] as const;
/** Whose account signs a post; "auto" follows the output format. */
export type SignPlatform = "auto" | Handle | "custom";

export const iconInks = [
  ["brand", "Original brand colours"],
  ["mono", "Signature text colour"],
  ["custom", "Custom colour"],
] as const;
export const iconAligns = [
  ["top", "Top of the text"],
  ["middle", "Middle"],
  ["bottom", "Bottom of the text"],
] as const;
export type IconStyle = {
  ink: (typeof iconInks)[number][0];
  /** Custom colour; empty until one is chosen. */
  color: string;
  /** Percentage of the signature text size. */
  size: number;
  /** Pixels between the icons and the text. */
  gap: number;
  /** Pixels between one icon and the next. */
  between: number;
  align: (typeof iconAligns)[number][0];
  opacity: number;
};
export const defaultIconStyle: IconStyle = {
  ink: "brand", color: "", size: 100, gap: 18, between: 16, align: "middle", opacity: 100,
};
export const iconLimits = {
  size: [60, 250],
  gap: [0, 80],
  between: [0, 80],
  opacity: [20, 100],
} as const satisfies Record<string, readonly [number, number]>;
