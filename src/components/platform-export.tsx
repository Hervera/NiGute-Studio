import { useState } from "react";
import { Download, X } from "lucide-react";
import JSZip from "jszip/dist/jszip.min.js";
import { png, save } from "../lib/files.ts";
import { ensureFonts, fontNotice } from "../canvas/fonts.ts";
import { showsPlatform } from "../model/kit.ts";
import type { Kit } from "../model/kit.ts";
import { outputProblems, platformPost } from "../model/outputs.ts";
import type { Sizing } from "../model/outputs.ts";
import { PlatformIcon } from "./platform-icon.tsx";
import type { Post } from "../model/post.ts";
import { contrastNotice, draw } from "../canvas/render.ts";
import { networks, socials } from "../model/social.ts";
import type { Network } from "../model/social.ts";

const sizings: [Sizing, string][] = [
  ["same", "Same dimensions, different signatures"],
  ["preset", "Each platform's own dimensions and signature"],
];
/** Works on copies and its own canvas, so the draft and its history stay as they are. */
export function PlatformExport({ post, kit, close }: { post: Post; kit: Kit; close: () => void }) {
  const [chosen, choose] = useState<readonly Network[]>(networks),
    [sizing, setSizing] = useState<Sizing>("same"),
    [status, say] = useState(""),
    [busy, wait] = useState(false);
  async function run() {
    wait(true);
    say("");
    try {
      const el = document.createElement("canvas"),
        pictures: [string, Blob][] = [],
        problems: string[] = [],
        notes: string[] = [];
      // Every picture is drawn and checked before any of them is saved.
      for (const id of networks.filter((n) => chosen.includes(n))) {
        const { name } = socials[id],
          copy = platformPost(post, id, sizing);
        await ensureFonts(copy, kit);
        const layout = draw(el, copy, kit),
          found = outputProblems(copy, layout, kit);
        problems.push(...found.map((p) => `${name}: ${p}`));
        if (layout.overflow === "padding") notes.push(`${name}: content runs into the padding.`);
        for (const note of [contrastNotice(copy, layout), fontNotice(copy, kit)])
          if (note) notes.push(`${name}: ${note}`);
        if (!problems.length) pictures.push([`NiGute-${id}.png`, await png(el)]);
      }
      if (problems.length) {
        say(["Nothing was exported. Correct this and try again.", ...problems].join("\n"));
        return;
      }
      const zip = new JSZip();
      for (const [name, blob] of pictures) zip.file(name, blob);
      save(await zip.generateAsync({ type: "blob" }), "NiGute-platforms.zip");
      say([`${pictures.length} ${pictures.length === 1 ? "picture" : "pictures"} exported.`, ...notes].join("\n"));
    } catch (e) {
      say(e instanceof Error ? e.message : "Export failed. Try again.");
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <section>
        <h2>Export for platforms</h2>
        <button aria-label="Close" onClick={close}>
          <X />
        </button>
      </section>
      <p>One ZIP with a picture for each platform, signed with its saved account. Your draft does not change.</p>
      <fieldset disabled={busy}>
        <legend>Platforms</legend>
        {networks.map((id) => {
          const { width, height } = platformPost(post, id, sizing);
          return (
            <label className="check" key={id}>
              <input
                type="checkbox"
                checked={chosen.includes(id)}
                onChange={() =>
                  choose(chosen.includes(id) ? chosen.filter((n) => n !== id) : [...chosen, id])
                }
              />
              <PlatformIcon id={id} />
              {socials[id].name}
              <small>{width} × {height}</small>
            </label>
          );
        })}
      </fieldset>
      <fieldset disabled={busy}>
        <legend>Dimensions</legend>
        {sizings.map(([id, name]) => (
          <label className="check" key={id}>
            <input type="radio" name="sizing" checked={sizing === id} onChange={() => setSizing(id)} />
            {name}
          </label>
        ))}
        {sizing === "preset" && (
          <small>X has no format of its own, so it keeps the current size. TikTok and Stories are kept clear of the areas the app covers.</small>
        )}
      </fieldset>
      {!showsPlatform(post.signMode) && !post.decor.author && (
        <small role="note">The current signature style shows no platform, so every picture has the same signature.</small>
      )}
      <button className="primary" disabled={busy || !chosen.length} onClick={run}>
        <Download />
        {busy ? "Preparing ZIP…" : "Export ZIP"}
      </button>
      <p role="status">{status}</p>
    </>
  );
}
