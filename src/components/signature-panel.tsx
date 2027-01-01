// Content, Signature: whose account signs the post, how, and a close look at it.
import { useEffect, useRef } from "react";
import type { RefObject } from "react";
import { ArrowDown, ArrowUp, ChevronDown, PenLine } from "lucide-react";
import { Choice } from "./content-panel.tsx";
import { ColorField, Group, NumberField } from "./controls.tsx";
import { ownUsername, signature, signModes, usernameFor, usesLogo } from "../model/kit.ts";
import type { Kit, SignMode } from "../model/kit.ts";
import type { Layout } from "../canvas/layout.ts";
import { PlatformIcon } from "./platform-icon.tsx";
import { platformOf } from "../model/platforms.ts";
import { WIDTH } from "../model/post.ts";
import type { Post } from "../model/post.ts";
import {
  defaultIconStyle, iconAligns, iconInks, iconLimits, networks, signPlatforms, socials,
} from "../model/social.ts";
import type { Handle, IconStyle, Network, SignPlatform } from "../model/social.ts";

/** The main preview, which the close-up is cut from. */
export type Picture = { canvas: RefObject<HTMLCanvasElement | null>; layout: Layout | null };
type Props = {
  post: Post;
  edit: (patch: Partial<Post>, tag?: string) => void;
  kit: Kit;
  picture: Picture;
};

/** A dropdown of radio buttons, because a select cannot show icons. */
function PlatformPicker({ post, edit }: Pick<Props, "post" | "edit">) {
  const box = useRef<HTMLDetailsElement>(null),
    followed = platformOf(post.platform).handle,
    nameOf = (id: SignPlatform) =>
      id === "auto" ? `Automatic (${socials[followed].name})` : id === "custom" ? "Custom" : socials[id].name,
    iconOf = (id: SignPlatform) =>
      id === "custom" ? <PenLine /> : <PlatformIcon id={id === "auto" ? followed : id} />;
  const close = (refocus: boolean) => {
    if (!box.current?.open) return;
    box.current.open = false;
    if (refocus) box.current.querySelector("summary")!.focus();
  };
  useEffect(() => {
    const outside = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) close(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, []);
  return (
    <div className="picker-field">
      <span>Signature platform</span>
      <details
        className="picker"
        ref={box}
        onToggle={(e) =>
          e.currentTarget.open && e.currentTarget.lastElementChild!.scrollIntoView({ block: "nearest" })
        }
        onKeyDown={(e) => {
          if (!box.current?.open || (e.key !== "Escape" && !(e.key === "Enter" && e.target instanceof HTMLInputElement))) return;
          e.preventDefault();
          close(true);
        }}
        onBlur={(e) => {
          if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) close(false);
        }}
      >
        <summary aria-label={`Signature platform: ${nameOf(post.signPlatform)}`}>
          {iconOf(post.signPlatform)}
          {nameOf(post.signPlatform)}
          <ChevronDown />
        </summary>
        <div role="radiogroup" aria-label="Signature platform">
          {signPlatforms.map((id) => (
            // Arrow keys also send a click, with no detail; only a pointer closes the list.
            <label key={id} onClick={(e) => e.detail > 0 && setTimeout(close, 0, true)}>
              <input
                type="radio"
                name="sign-platform"
                checked={post.signPlatform === id}
                onChange={() => edit({ signPlatform: id }, "signPlatform")}
              />
              {iconOf(id)}
              {nameOf(id)}
            </label>
          ))}
        </div>
      </details>
    </div>
  );
}

/** Which networks a row of icons shows, and in what order. */
function IconRow({ post, edit }: Pick<Props, "post" | "edit">) {
  const on = post.signIcons,
    set = (signIcons: Network[]) => edit({ signIcons }),
    move = (from: number, by: number) => {
      const next = [...on];
      [next[from], next[from + by]] = [next[from + by], next[from]];
      set(next);
    };
  return (
    <div className="icon-row" role="group" aria-label="Icons to show">
      {[...on, ...networks.filter((id) => !on.includes(id))].map((id) => {
        const i = on.indexOf(id),
          { name } = socials[id];
        return (
          <div key={id}>
            <label className="check">
              <input
                type="checkbox"
                checked={i >= 0}
                onChange={() => set(i >= 0 ? on.filter((x) => x !== id) : [...on, id])}
              />
              <PlatformIcon id={id} />
              {name}
            </label>
            <button aria-label={`Move ${name} earlier`} disabled={i < 1} onClick={() => move(i, -1)}>
              <ArrowUp />
            </button>
            <button
              aria-label={`Move ${name} later`}
              disabled={i < 0 || i === on.length - 1}
              onClick={() => move(i, 1)}
            >
              <ArrowDown />
            </button>
          </div>
        );
      })}
      {!on.length && <small>No icons chosen, so only the website is shown.</small>}
    </div>
  );
}

function IconSettings({ post, edit }: Pick<Props, "post" | "edit">) {
  const style = post.iconStyle,
    set = (patch: Partial<IconStyle>) =>
      edit({ iconStyle: { ...style, ...patch } }, "icon" + Object.keys(patch));
  return (
    <Group title="Icon settings" onReset={() => edit({ iconStyle: defaultIconStyle })}>
      <Choice label="Icon colour" value={style.ink} options={iconInks} onChange={(ink) => set({ ink })} />
      {style.ink === "custom" && (
        <ColorField
          label="Custom icon colour"
          value={style.color || post.styles.handle.color}
          onChange={(color) => set({ color })}
        />
      )}
      <small>
        {style.ink === "custom"
          ? "LinkedIn, TikTok and X rule out other colours, so they stay black or white. Meta supplies Instagram's glyph only as a gradient or in black or white."
          : style.ink === "brand"
            ? "LinkedIn is blue, and the others are black or white. An icon that would be lost on the background changes to black or white."
            : "LinkedIn, TikTok and X publish rules against tinting their logos."}{" "}
        Colour alone does not make a logo approved for use: TikTok asks for written permission first.
      </small>
      {(
        [
          ["size", "Icon size", "% of text"],
          ["gap", "Space before the text", "px"],
          ["between", "Space between icons", "px"],
          ["opacity", "Icon opacity", "%"],
        ] as const
      ).map(([key, label, unit]) => (
        <NumberField
          key={key}
          label={label}
          unit={unit}
          value={style[key]}
          range={iconLimits[key]}
          onChange={(n) => set({ [key]: n })}
        />
      ))}
      <Choice
        label="Vertical alignment"
        value={style.align}
        options={iconAligns}
        onChange={(align) => set({ align })}
      />
    </Group>
  );
}

/** An enlarged part of the real picture, so it cannot differ from the export. */
function CloseUp({ picture }: { picture: Picture }) {
  const ref = useRef<HTMLCanvasElement>(null),
    { canvas, layout } = picture,
    box = layout?.signature;
  useEffect(() => {
    const from = canvas.current,
      to = ref.current;
    if (!from || !to || !box) return;
    const k = from.width / WIDTH,
      width = Math.min(WIDTH, Math.max(460, box.width + 72)),
      height = Math.min(from.height / k, box.height + 64),
      within = (at: number, size: number, all: number) => Math.min(all - size, Math.max(0, at - size / 2)),
      // Whole pixels, so the copy is exact.
      x = Math.floor(within(box.x + box.width / 2, width, WIDTH) * k),
      y = Math.floor(within(box.y + box.height / 2, height, from.height / k) * k);
    to.width = Math.floor(width * k);
    to.height = Math.floor(height * k);
    to.getContext("2d")!.drawImage(from, -x, -y);
  }, [canvas, layout, box]);
  return (
    <figure className="close-up">
      <figcaption>Signature preview</figcaption>
      {box ? (
        <canvas ref={ref} role="img" aria-label="Signature preview" />
      ) : (
        <small>{layout ? "Nothing is drawn with these settings." : "Loading fonts…"}</small>
      )}
    </figure>
  );
}

export function SignaturePanel({ post, edit, kit, picture }: Props) {
  const mode = post.signMode,
    named = mode.endsWith("username") || post.decor.author,
    platform = named || mode === "icon",
    icons = signature(post, kit).icons.length > 0 || mode === "icons-website";
  return (
    <fieldset className="signature">
      <legend>Signature</legend>
      <PlatformPicker post={post} edit={edit} />
      <Choice<SignMode>
        label="Show"
        value={mode}
        options={signModes}
        onChange={(signMode) => edit({ signMode })}
      />
      {!platform && mode !== "none" && (
        <small>This style looks the same for every platform.</small>
      )}
      {named && (
        <label>
          Username
          <input
            value={usernameFor(post, kit)}
            maxLength={200}
            onChange={(e) => edit(ownUsername(post, e.target.value), "handle")}
          />
        </label>
      )}
      {named && post.signPlatform !== "custom" && (
        <small>Typing here changes this post only. Saved accounts are under Style, Brand and signatures.</small>
      )}
      {platform && post.signPlatform === "custom" && mode.startsWith("icon") && (
        <Choice<"auto" | Handle>
          label="Icon"
          value={post.signIcon}
          options={[["auto", "Same as the output platform"], ...[...networks, "website" as const].map((id) => [id, socials[id].name] as const)]}
          onChange={(signIcon) => edit({ signIcon })}
        />
      )}
      {mode === "text" && (
        <label>
          Signature text
          <input
            value={post.signText}
            maxLength={200}
            onChange={(e) => edit({ signText: e.target.value }, "signText")}
          />
        </label>
      )}
      {mode === "icons-website" && <IconRow post={post} edit={edit} />}
      {usesLogo(mode) && !kit.logo && (
        <small>
          The logo was removed, so none is drawn. Add one under Style, Brand and signatures.
        </small>
      )}
      {icons && <IconSettings post={post} edit={edit} />}
      <CloseUp picture={picture} />
    </fieldset>
  );
}
