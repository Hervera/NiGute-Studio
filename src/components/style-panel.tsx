import { Fragment, useState } from "react";
import { Copy, LayoutGrid, RotateCcw, Save, Trash2, Upload } from "lucide-react";
import { Choice } from "./content-panel.tsx";
import {
  AlignField,
  ColorField,
  Group,
  NumberField,
  Toggle,
} from "./controls.tsx";
import { bundledFonts, facesOf, systemFonts, weightNames } from "../canvas/font-list.ts";
import { defaultKit, readLogo } from "../model/kit.ts";
import type { Kit } from "../model/kit.ts";
import {
  designOf,
  editEmphasis,
  editSection,
  iconNames,
  limits,
  listKinds,
  resetSection,
  sectionKeys,
  setEmphasisInherit,
  setLinkFonts,
  setLinkSizes,
  setMarker,
  statLayouts,
} from "../model/post.ts";
import type { Design, Post, SectionKey, SectionStyle, Template } from "../model/post.ts";
import type { Handle } from "../model/social.ts";
import { applyDesign, kindOf, templateFor, templates as builtIn } from "../model/templates.ts";

export type Edit = (change: (post: Post) => Post, tag?: string) => void;
type Props = {
  post: Post;
  edit: Edit;
  templates: Template[];
  setTemplates: (list: Template[]) => boolean;
  notify: (message: string) => void;
  kit: Kit;
  setKit: (kit: Kit) => void;
  browse: () => void;
};

type TypeStyle = Pick<
  SectionStyle,
  "font" | "size" | "weight" | "italic" | "color" | "letterSpacing"
>;
/** The controls shared by every section and by emphasised words. */
function TypeFields(props: {
  value: TypeStyle;
  set: (patch: Partial<TypeStyle>) => void;
}) {
  const { value: s, set } = props,
    fonts = [...bundledFonts, ...systemFonts],
    faces = facesOf(s.font);
  return (
    <>
      <label>
        Font family
        <select value={s.font} onChange={(e) => set({ font: e.target.value })}>
          {!fonts.includes(s.font) && <option>{s.font}</option>}
          <optgroup label="Bundled">
            {bundledFonts.map((f) => (
              <option key={f}>{f}</option>
            ))}
          </optgroup>
          <optgroup label="From this device">
            {systemFonts.map((f) => (
              <option key={f}>{f}</option>
            ))}
          </optgroup>
        </select>
      </label>
      <label>
        Font weight
        <select
          value={s.weight}
          onChange={(e) => set({ weight: +e.target.value })}
        >
          {faces.weights.map((w) => (
            <option key={w} value={w}>
              {weightNames[w]} {w}
            </option>
          ))}
        </select>
      </label>
      <NumberField
        label="Font size"
        unit="px"
        value={s.size}
        range={limits.size}
        onChange={(size) => set({ size })}
      />
      {faces.italic && (
        <Toggle
          label="Italic"
          value={s.italic}
          onChange={(italic) => set({ italic })}
        />
      )}
      <ColorField
        label="Text colour"
        value={s.color}
        onChange={(color) => set({ color })}
      />
      <NumberField
        label="Letter spacing"
        unit="px"
        step={0.1}
        value={s.letterSpacing}
        range={limits.letterSpacing}
        onChange={(letterSpacing) => set({ letterSpacing })}
      />
    </>
  );
}

function EmphasisGroup(props: { post: Post; edit: Edit; defaults: Design }) {
  const { post, edit, defaults } = props,
    { emphasis: color, emphasisStyle } = post;
  const recolor = (emphasis: string) =>
    edit((p) => ({ ...p, emphasis }), "emphasis");
  return (
    <Group
      title="Emphasis"
      onReset={() =>
        edit((p) => ({
          ...p,
          emphasis: defaults.emphasis,
          emphasisStyle: defaults.emphasisStyle,
        }))
      }
    >
      <Toggle
        label="Inherit typography from body"
        value={emphasisStyle.inherit}
        onChange={(on) => edit((p) => setEmphasisInherit(p, on))}
      />
      {emphasisStyle.inherit ? (
        <ColorField label="Text colour" value={color} onChange={recolor} />
      ) : (
        <TypeFields
          value={{ ...emphasisStyle, color }}
          set={({ color, ...patch }) =>
            color
              ? recolor(color)
              : edit(
                  (p) => editEmphasis(p, patch),
                  "emphasis" + Object.keys(patch),
                )
          }
        />
      )}
    </Group>
  );
}

function SectionGroup(props: {
  title: string;
  id: SectionKey;
  post: Post;
  edit: Edit;
  defaults: Design;
}) {
  const { title, id, post, edit, defaults } = props,
    s = post.styles[id];
  const set = (patch: Partial<typeof s>) =>
    edit((p) => editSection(p, id, patch), id + Object.keys(patch));
  return (
    <Group
      title={title}
      onReset={() => edit((p) => resetSection(p, id, defaults))}
    >
      <TypeFields value={s} set={set} />
      <Toggle
        label="Capital letters"
        value={s.uppercase}
        onChange={(uppercase) => set({ uppercase })}
      />
      <NumberField
        label="Line height"
        step={0.01}
        value={s.lineHeight}
        range={limits.lineHeight}
        onChange={(lineHeight) => set({ lineHeight })}
      />
      <AlignField
        label={`${title} alignment`}
        value={s.align}
        onChange={(align) => set({ align })}
      />
      <NumberField
        label="Space before"
        unit="px"
        value={s.before}
        range={limits.space}
        onChange={(before) => set({ before })}
      />
      <NumberField
        label="Space after"
        unit="px"
        value={s.after}
        range={limits.space}
        onChange={(after) => set({ after })}
      />
    </Group>
  );
}

type GroupProps = { post: Post; edit: Edit; defaults: Design };
/** Settings that only some layouts have. */
function LayoutGroups(props: GroupProps & { shown: Set<SectionKey>; kit: Kit }) {
  const { post, edit, defaults, shown, kit } = props,
    { decor, page, list, stats } = post,
    { flow } = kindOf(post);
  const set = <K extends "decor" | "page" | "list" | "stats">(key: K, patch: Partial<Design[K]>) =>
    edit((p) => ({ ...p, [key]: { ...p[key], ...patch } }), key + Object.keys(patch));
  const reset = (...keys: ("decor" | "page" | "list" | "stats")[]) =>
    edit((p) => ({ ...p, ...Object.fromEntries(keys.map((k) => [k, defaults[k]])) }));
  return (
    <>
      {post.kind === "notebook" && (
        <Group title="Notebook page" onReset={() => reset("page")}>
          <Toggle label="Ruled lines" value={page.rules} onChange={(rules) => set("page", { rules })} />
          <NumberField
            label="Rule spacing"
            unit="px"
            value={page.spacing}
            range={limits.spacing}
            onChange={(spacing) => set("page", { spacing })}
          />
          <ColorField label="Rule colour" value={page.color} onChange={(color) => set("page", { color })} />
          <NumberField
            label="Rule opacity"
            unit="%"
            value={page.opacity}
            range={[0, 100]}
            onChange={(opacity) => set("page", { opacity })}
          />
          <Toggle label="Margin line" value={page.margin} onChange={(margin) => set("page", { margin })} />
          <Choice
            label="Handwriting style"
            value={handwriting.some(([f]) => f === post.styles.items.font) ? post.styles.items.font : ""}
            options={
              handwriting.some(([f]) => f === post.styles.items.font)
                ? handwriting
                : [["", "Your own fonts"], ...handwriting]
            }
            onChange={(font) => font && edit((p) => setHandwriting(p, font))}
          />
        </Group>
      )}
      {shown.has("items") && (
        <Group title="List" onReset={() => reset("list")}>
          <Choice label="Marks" value={list.kind} options={listKinds} onChange={(kind) => set("list", { kind })} />
          <ColorField
            label={list.kind === "check" ? "Checkmark colour" : "Mark colour"}
            value={list.color}
            onChange={(color) => set("list", { color })}
          />
        </Group>
      )}
      {shown.has("value") && (
        <Group title="Statistics" onReset={() => reset("stats")}>
          <Choice
            label="Arrangement"
            value={stats.layout}
            options={statLayouts}
            onChange={(layout) => set("stats", { layout })}
          />
          <Toggle
            label="Divider lines"
            value={stats.dividers}
            onChange={(dividers) => set("stats", { dividers })}
          />
        </Group>
      )}
      <Group title="Decoration" onReset={() => reset("decor")}>
        {flow.includes("byline") && (
          <Toggle
            label="Author header"
            value={decor.author}
            onChange={(author) => set("decor", { author })}
          />
        )}
        {flow.includes("icon") && (
          <Choice
            label="Icon"
            value={decor.icon}
            options={iconNames.map((name) => [name, name === "none" ? "No icon" : name[0].toUpperCase() + name.slice(1)])}
            onChange={(icon) => set("decor", { icon })}
          />
        )}
        {shown.has("category") && (
          <Toggle label="Filled category label" value={decor.pill} onChange={(pill) => set("decor", { pill })} />
        )}
        {flow.includes("quote") && (
          <Toggle label="Opening quotation mark" value={decor.quote} onChange={(quote) => set("decor", { quote })} />
        )}
        {flow.includes("separator") && (
          <Toggle
            label="Line above the closing statement"
            value={decor.separator}
            onChange={(separator) => set("decor", { separator })}
          />
        )}
        <ColorField
          label="Decoration colour"
          value={decor.color}
          onChange={(color) => set("decor", { color })}
        />
        <Choice
          label="Logo in a corner"
          value={decor.logo}
          options={[
            ["none", "None"],
            ["left", "Top left"],
            ["right", "Top right"],
          ]}
          onChange={(logo) => set("decor", { logo })}
        />
        {!kit.logo && (decor.logo !== "none" || decor.author) && (
          <small>The logo was removed. Add one under Brand and signatures to show it here.</small>
        )}
      </Group>
    </>
  );
}
const handwriting = [
  ["Caveat", "Flowing (Caveat)"],
  ["Patrick Hand", "Neat print (Patrick Hand)"],
  ["Lora", "Typeset (Lora)"],
] as const satisfies readonly (readonly [string, string])[];
/** Changes every section the notebook writes by hand. */
const setHandwriting = (post: Post, font: string) =>
  (["title", "body", "items", "closing", "note"] as const).reduce(
    (p, key) => editSection(p, key, { font }),
    editEmphasis({ ...post, linkFonts: false }, { font, weight: 700 }),
  );

const handleNames: [Handle, string][] = [
  ["instagram", "Instagram"],
  ["tiktok", "TikTok"],
  ["linkedin", "LinkedIn"],
  ["x", "X"],
  ["website", "Website, and everywhere else"],
];
function BrandGroup(props: Pick<Props, "kit" | "setKit" | "notify">) {
  const { kit, setKit, notify } = props;
  return (
    <Group title="Brand and signatures">
      <small>Saved in this browser and used by every post.</small>
      <label>
        Display name
        <input value={kit.name} maxLength={80} onChange={(e) => setKit({ ...kit, name: e.target.value })} />
      </label>
      {handleNames.map(([key, name]) => (
        <div key={key} className="account">
          <label>
            {name}
            <input
              value={kit.handles[key]}
              maxLength={80}
              onChange={(e) => setKit({ ...kit, handles: { ...kit.handles, [key]: e.target.value } })}
            />
          </label>
          <input
            type="url"
            aria-label={`${key === "website" ? "Website" : name} address`}
            placeholder="https://"
            value={kit.links[key]}
            maxLength={200}
            onChange={(e) => setKit({ ...kit, links: { ...kit.links, [key]: e.target.value } })}
          />
        </div>
      ))}
      <small>The addresses are kept for reference and never appear in a picture.</small>
      <div className="row logo">
        {kit.logo && <img src={kit.logo} alt="Your logo" />}
        <label className="upload">
          <Upload />
          {kit.logo ? "Replace logo" : "Upload logo"}
          <input
            type="file"
            hidden
            accept="image/png,image/svg+xml,image/jpeg,image/webp"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              try {
                setKit({ ...kit, logo: await readLogo(file) });
              } catch {
                notify("That picture could not be read. Try a PNG, SVG or JPEG.");
              }
            }}
          />
        </label>
        {kit.logo && (
          <button onClick={() => setKit({ ...kit, logo: "" })}>
            <Trash2 />
            Remove
          </button>
        )}
        {kit.logo !== defaultKit.logo && (
          <button onClick={() => setKit({ ...kit, logo: defaultKit.logo })}>
            <RotateCcw />
            Use the NiGute logo
          </button>
        )}
      </div>
    </Group>
  );
}

function TemplateGroup(props: Props) {
  const { post, edit, templates, setTemplates, notify, browse } = props;
  const [name, setName] = useState("");
  const custom = templates.find((t) => t.id === post.template),
    original = templateFor(post.template);
  const add = (title: string, design: Design) => {
    const id = "custom-" + Date.now().toString(36);
    if (!setTemplates([...templates, { id, name: title, design }])) {
      notify("The template could not be saved in this browser.");
      return;
    }
    edit((p) => ({ ...p, template: id }));
    notify(`Saved “${title}”.`);
  };
  return (
    <Group title="Templates">
      <button className="browse-all" onClick={browse}>
        <LayoutGrid />
        Browse the gallery
      </button>
      <label>
        Template
        <select
          value={custom?.id ?? original.id}
          onChange={(e) => {
            const id = e.target.value,
              { design } = [...builtIn, ...templates].find((t) => t.id === id)!;
            edit((p) => applyDesign(p, design, id));
          }}
        >
          <optgroup label="Built in">
            {builtIn.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </optgroup>
          {templates.length > 0 && (
            <optgroup label="My templates">
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </optgroup>
          )}
        </select>
      </label>
      <div className="row">
        <button
          title="Copy the style shown now as a new template"
          onClick={() =>
            add(`${custom?.name ?? original.name} copy`, designOf(post))
          }
        >
          <Copy />
          Duplicate
        </button>
        {custom && (
          <>
            <button
              title="Overwrite this template with the current style"
              onClick={() => {
                const ok = setTemplates(
                  templates.map((t) =>
                    t.id === custom.id ? { ...t, design: designOf(post) } : t,
                  ),
                );
                notify(
                  ok
                    ? `Updated “${custom.name}”.`
                    : "The template could not be saved in this browser.",
                );
              }}
            >
              <Save />
              Update
            </button>
            <button
              onClick={() => {
                if (!confirm(`Delete the template “${custom.name}”?`)) return;
                if (setTemplates(templates.filter((t) => t !== custom)))
                  edit((p) => ({
                    ...p,
                    template: builtIn.find((t) => t.design.kind === p.kind)!.id,
                  }));
              }}
            >
              <Trash2 />
              Delete
            </button>
          </>
        )}
      </div>
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          add(name.trim(), designOf(post));
          setName("");
        }}
      >
        <input
          aria-label="New template name"
          placeholder="Save current style as…"
          maxLength={40}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button disabled={!name.trim()}>
          <Save />
          Save
        </button>
      </form>
    </Group>
  );
}

const styled: [SectionKey, string][] = [
  ["category", "Category"],
  ["title", "Headline"],
  ["intro", "Introduction"],
  ["body", "Body"],
  ["items", "List text"],
  ["value", "Large numbers"],
  ["label", "Number labels"],
  ["detail", "Number explanations"],
  ["author", "Author"],
  ["closing", "Closing line"],
  ["note", "Small notes"],
  ["handle", "Signature"],
];
/** The text styles a layout uses. */
function stylesOf(post: Post) {
  const { flow } = kindOf(post),
    out = new Set<SectionKey>();
  for (const slot of flow)
    if (slot === "stats") for (const k of ["value", "label", "detail"] as const) out.add(k);
    else if (slot === "date") out.add("note");
    else if (slot === "byline") out.add("author");
    else if (slot !== "icon" && slot !== "quote" && slot !== "separator") out.add(slot);
  return out;
}

export function StylePanel(props: Props) {
  const { post, edit, templates, kit, setKit, notify } = props,
    shown = stylesOf(post),
    { marker, texture } = post;
  const defaults =
    templates.find((t) => t.id === post.template)?.design ??
    templateFor(post.template).design;
  const set = (patch: Partial<Post>) =>
    edit((p) => ({ ...p, ...patch }), String(Object.keys(patch)));
  const mark = (patch: Partial<Post["marker"]>) =>
    edit(
      (p) => ({ ...p, marker: { ...p.marker, ...patch } }),
      "marker" + Object.keys(patch),
    );
  const aligned = post.styles[[...shown][0]].align;
  const section = { post, edit, defaults };
  return (
    <>
      <Toggle
        label="Link font families"
        value={post.linkFonts}
        onChange={(on) => edit((p) => setLinkFonts(p, on))}
      />
      <Toggle
        label="Link font sizes"
        value={post.linkSizes}
        onChange={(on) => edit((p) => setLinkSizes(p, on))}
      />
      <Toggle
        label="Smart-fit text"
        value={post.smartFit}
        onChange={(smartFit) => set({ smartFit })}
      />
      <AlignField
        label="Align everything"
        value={
          [...shown].every((k) => post.styles[k].align === aligned)
            ? aligned
            : undefined
        }
        onChange={(align) =>
          edit((p) =>
            sectionKeys.reduce((d, k) => editSection(d, k, { align }), p),
          )
        }
      />
      <TemplateGroup {...props} />
      {styled
        .filter(([id]) => shown.has(id))
        .map(([id, title]) => (
          <Fragment key={id}>
            <SectionGroup title={title} id={id} {...section} />
            {id === "body" && <EmphasisGroup {...section} />}
          </Fragment>
        ))}
      <LayoutGroups {...section} shown={shown} kit={kit} />
      <BrandGroup kit={kit} setKit={setKit} notify={notify} />
      <Group
        title="Spacing"
        onReset={() =>
          set({
            anchor: defaults.anchor,
            footer: defaults.footer,
            padX: defaults.padX,
            padY: defaults.padY,
            offsetY: defaults.offsetY,
            paragraphGap: defaults.paragraphGap,
          })
        }
      >
        <Choice
          label="Content position"
          value={post.anchor}
          options={[
            ["top", "Top"],
            ["center", "Middle"],
            ["bottom", "Bottom"],
          ]}
          onChange={(anchor) => set({ anchor })}
        />
        <Toggle
          label="Signature at the foot of the picture"
          value={post.footer}
          onChange={(footer) => set({ footer })}
        />
        <NumberField
          label="Horizontal padding"
          unit="px"
          value={post.padX}
          range={limits.padX}
          onChange={(padX) => set({ padX })}
        />
        <NumberField
          label="Vertical padding"
          unit="px"
          value={post.padY}
          range={limits.padY}
          onChange={(padY) => set({ padY })}
        />
        <NumberField
          label="Vertical offset"
          unit="px"
          value={post.offsetY}
          range={limits.offsetY}
          onChange={(offsetY) => set({ offsetY })}
        />
        <NumberField
          label="Paragraph spacing"
          unit="px"
          value={post.paragraphGap}
          range={limits.paragraphGap}
          onChange={(paragraphGap) => set({ paragraphGap })}
        />
      </Group>
      <Group
        title="Highlighter"
        onReset={() =>
          edit((p) => ({
            ...setMarker(p, defaults.marker.on),
            marker: defaults.marker,
          }))
        }
      >
        <Toggle
          label="Highlight headline"
          value={marker.on}
          onChange={(on) => edit((p) => setMarker(p, on))}
        />
        <ColorField
          label="Highlight colour"
          value={marker.color}
          onChange={(color) => mark({ color })}
        />
        <NumberField
          label="Opacity"
          unit="%"
          value={marker.opacity}
          range={limits.opacity}
          onChange={(opacity) => mark({ opacity })}
        />
        <NumberField
          label="Thickness"
          unit="% of text"
          value={marker.thickness}
          range={limits.thickness}
          onChange={(thickness) => mark({ thickness })}
        />
        <NumberField
          label="Vertical position"
          unit="% of text"
          value={marker.offset}
          range={limits.offset}
          onChange={(offset) => mark({ offset })}
        />
        <NumberField
          label="Extend past text"
          unit="px"
          value={marker.extend}
          range={limits.extend}
          onChange={(extend) => mark({ extend })}
        />
      </Group>
      <Group
        title="Paper"
        onReset={() =>
          set({ background: defaults.background, texture: defaults.texture })
        }
      >
        <ColorField
          label="Background colour"
          value={post.background}
          onChange={(background) => set({ background })}
        />
        <Toggle
          label="Paper texture"
          value={texture.on}
          onChange={(on) => set({ texture: { ...texture, on } })}
        />
        <NumberField
          label="Texture intensity"
          unit="%"
          value={texture.intensity}
          range={limits.intensity}
          onChange={(intensity) => set({ texture: { ...texture, intensity } })}
        />
      </Group>
      <button
        className="reset"
        onClick={() => edit((p) => ({ ...p, ...defaults }))}
      >
        <RotateCcw />
        Reset style to template defaults
      </button>
    </>
  );
}
