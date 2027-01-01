import { useState } from "react";
import { Download, Upload, X } from "lucide-react";
import { save } from "../lib/files.ts";
import { packData, unpackData } from "../lib/studio-data.ts";
import type { StudioData } from "../lib/studio-data.ts";
import { defaultKit, loadLogo } from "../model/kit.ts";

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
function Summary({ title, data }: { title: string; data: StudioData }) {
  const { draft, templates, favourites, kit } = data,
    words = (draft.title || draft.body).trim().replace(/\s+/g, " ");
  return (
    <div>
      <b>{title}</b>
      <ul>
        <li>Draft: {words ? (words.length > 60 ? words.slice(0, 60) + "…" : words) : "no headline or body"}</li>
        <li>{count(templates.length, "custom template")}</li>
        <li>{count(favourites.length, "favourite")}</li>
        <li>Brand: {kit.name || "no name"}, {kit.handles.instagram || "no Instagram name"}</li>
        <li>Logo: {!kit.logo ? "none" : kit.logo === defaultKit.logo ? "NiGute icon" : "uploaded"}</li>
      </ul>
    </div>
  );
}
/** Exports everything this browser keeps, and replaces it with an exported file. */
export function DataPanel({ data, replace, close }: {
  data: StudioData;
  /** Stores and shows the data, or changes nothing and returns false. */
  replace: (data: StudioData) => boolean;
  close: () => void;
}) {
  const [found, review] = useState<{ data: StudioData; exported: string } | null>(null),
    [status, say] = useState("");
  async function read(file: File) {
    review(null);
    say("");
    try {
      const next = unpackData(await file.text());
      await loadLogo(next.data.kit).catch(() => {
        throw Error("Nothing was imported. The logo in this file cannot be read.");
      });
      review(next);
    } catch (e) {
      say(e instanceof Error ? e.message : "The file could not be read.");
    }
  }
  const made = found ? new Date(found.exported) : null;
  return (
    <>
      <section>
        <h2>Studio data</h2>
        <button aria-label="Close" onClick={close}>
          <X />
        </button>
      </section>
      <p>
        Your draft, custom templates, favourites, brand settings, signatures and logo are kept by this
        browser, for this address only. Export them here, then import the file where you want to work.
      </p>
      <button
        onClick={() => {
          save(
            new Blob([packData(data)], { type: "application/json" }),
            `NiGute-studio-data-${new Date().toISOString().slice(0, 10)}.json`,
          );
          say("Studio data exported.");
        }}
      >
        <Download />
        Export Studio Data
      </button>
      <label className="primary">
        <Upload />
        Import Studio Data
        <input
          hidden
          type="file"
          accept=".json"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) read(f);
            e.target.value = "";
          }}
        />
      </label>
      {found && (
        <div className="replace">
          <Summary
            title={"In the file" + (made && !isNaN(+made) ? `, exported ${made.toLocaleString()}` : "")}
            data={found.data}
          />
          <Summary title="Here now, and replaced by the file" data={data} />
          <p>Export your current data first if you want to keep it. Undo brings back only the draft.</p>
          <div className="choices">
            <button
              className="primary"
              onClick={() => {
                review(null);
                say(
                  replace(found.data)
                    ? "Studio data imported."
                    : "Nothing was imported. This browser could not store the data.",
                );
              }}
            >
              Replace my data
            </button>
            <button onClick={() => review(null)}>Cancel</button>
          </div>
        </div>
      )}
      <p role="status">{status}</p>
    </>
  );
}
