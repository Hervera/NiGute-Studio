import { isBrand, socials } from "../model/social.ts";
import type { Handle } from "../model/social.ts";

/** The same shapes the pictures use, for the editor's own controls. */
export function PlatformIcon({ id }: { id: Handle }) {
  const { path, box } = socials[id];
  return (
    <svg
      className={isBrand(id) ? "platform-icon" : "platform-icon outlined"}
      viewBox={`${box[0]} ${box[1]} ${box[2]} ${box[2]}`}
      aria-hidden="true"
    >
      <path d={path} />
    </svg>
  );
}
