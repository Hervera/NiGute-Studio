import { NumberField, Toggle } from "./controls.tsx";
import { setZone } from "./kit.ts";
import type { Kit } from "./kit.ts";
import { customSize, platformOf, platforms, zoneBoxes, zoneSize, zonesOf } from "./platforms.ts";
import type { PlatformId } from "./platforms.ts";
import type { Post } from "./post.ts";

export function PlatformBar(props: {
  post: Post;
  edit: (patch: Partial<Post>, tag?: string) => void;
  kit: Kit;
  setKit: (kit: Kit) => void;
  guides: boolean;
  showGuides: (on: boolean) => void;
}) {
  const { post, edit, kit, setKit, guides, showGuides } = props,
    zones = zonesOf(post.platform, kit.zones);
  return (
    <div className="platform">
      <select
        aria-label="Platform"
        value={post.platform}
        onChange={(e) => {
          const { id, width, height } = platformOf(e.target.value as PlatformId);
          // A custom size starts from the one in use.
          edit(id === "custom" ? { platform: id } : { platform: id, width, height });
        }}
      >
        {platforms.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
            {p.id === "custom" ? "" : ` · ${p.width} × ${p.height}`}
          </option>
        ))}
      </select>
      {post.platform === "custom" &&
        (["width", "height"] as const).map((side) => (
          <NumberField
            key={side}
            label={side === "width" ? "Width" : "Height"}
            unit="px"
            value={post[side]}
            range={customSize}
            onChange={(n) => edit({ [side]: Math.round(n) }, side)}
          />
        ))}
      {zones.length > 0 && (
        <>
          <Toggle label="Show safe areas" value={guides} onChange={showGuides} />
          <Toggle
            label="Fit content within safe areas"
            value={post.fitSafe}
            onChange={(fitSafe) => edit({ fitSafe })}
          />
          {guides && (
            <details>
              <summary>Adjust safe areas</summary>
              <small>
                Approximate, because each app changes with the device. Never part of the
                exported picture.
              </small>
              {zones.map((z) => (
                <NumberField
                  key={z.id}
                  label={z.label}
                  unit="px"
                  value={z.size}
                  range={zoneSize}
                  onChange={(size) => setKit(setZone(kit, post.platform, z.id, size))}
                />
              ))}
              <button
                className="reset"
                onClick={() => {
                  const { [post.platform]: _, ...rest } = kit.zones;
                  setKit({ ...kit, zones: rest });
                }}
              >
                Reset safe areas
              </button>
            </details>
          )}
        </>
      )}
    </div>
  );
}
/** Page elements above the canvas, so they can never reach an export. */
export function SafeAreas({ platform, kit }: { platform: PlatformId; kit: Kit }) {
  const { width, height } = platformOf(platform);
  return (
    <div className="guides" aria-hidden="true">
      {zoneBoxes(platform, kit.zones).map((z) => (
        <span
          key={z.id}
          className={z.edge}
          style={{
            left: `${(z.x / width) * 100}%`,
            top: `${(z.y / height) * 100}%`,
            width: `${(z.width / width) * 100}%`,
            height: `${(z.height / height) * 100}%`,
          }}
        >
          {z.label}
        </span>
      ))}
    </div>
  );
}
