import { outlined, socials } from "./social.ts";
import type { Handle } from "./social.ts";

/** The same shapes the pictures use, for the editor's own controls. */
export function PlatformIcon({ id }: { id: Handle }) {
  return (
    <svg
      className={outlined(id) ? "platform-icon outlined" : "platform-icon"}
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path d={socials[id].path} />
    </svg>
  );
}
