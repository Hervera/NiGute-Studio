// One post for several platforms: what each picture is, and what would stop it.
import { accountOf, logoImage, signature, usesLogo } from "./kit.ts";
import type { Kit } from "./kit.ts";
import type { Layout } from "./layout.ts";
import { hasWords } from "./measure.ts";
import { platformOf, platforms, safeProblem } from "./platforms.ts";
import type { Post } from "./post.ts";
import { socials } from "./social.ts";
import type { Network } from "./social.ts";

/** "same" keeps the canvas; "preset" gives each platform its own format. */
export type Sizing = "same" | "preset";

/** A copy of the post as one platform gets it. The post itself is not touched. */
export function platformPost(post: Post, network: Network, sizing: Sizing): Post {
  const signed: Post = { ...post, signPlatform: network };
  // A format already made for this platform, such as a square, stays as it is.
  if (sizing === "same" || platformOf(post.platform).handle === network) return signed;
  const preset = platforms.find((p) => p.handle === network);
  if (!preset) return signed;
  const { id, width, height, zones } = preset;
  return { ...signed, platform: id, width, height, fitSafe: zones.length > 0 };
}
/** Everything that keeps a picture from being exported, in plain words. */
export function outputProblems(post: Post, layout: Layout, kit: Kit): string[] {
  const { signMode: mode } = post,
    { text } = signature(post, kit),
    unsafe = post.fitSafe && safeProblem(post, kit.zones);
  return [
    layout.overflow === "canvas" &&
      `the content is too ${layout.sides.x ? "wide" : "tall"} for ${post.width} × ${post.height} px and would be cut off.`,
    unsafe,
    usesLogo(mode) && !logoImage(kit) &&
      (kit.logo ? "the logo could not be read." : "the signature needs a logo, and none has been added."),
    mode.endsWith("username") && !hasWords(text) &&
      `no username is saved for ${socials[accountOf(post)].name}.`,
    mode.endsWith("website") && !hasWords(text) && "no website is saved.",
    mode === "text" && !hasWords(text) && "the custom signature text is empty.",
    mode === "icons-website" && !post.signIcons.length && "no social media icons are chosen for the signature.",
  ].filter((p): p is string => !!p);
}
