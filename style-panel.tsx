import { useState } from "react";
import { Copy, RotateCcw, Save, Trash2 } from "lucide-react";
import {
  AlignField,
  ColorField,
  Group,
  NumberField,
  Toggle,
} from "./controls.tsx";
import { bundledFonts, facesOf, systemFonts, weightNames } from "./font-list.ts";
import {
  designOf,
  editEmphasis,
  editSection,
  limits,
  resetSection,
  sectionKeys,
  setEmphasisInherit,
  setLinkFonts,
  setLinkSizes,
  setMarker,
  themeDesign,
  themes,
} from "./post.ts";
import type { Design, Post, SectionKey, SectionStyle, Template } from "./post.ts";

export type Edit = (change: (post: Post) => Post, tag?: string) => void;
type Props = {
  post: Post;
  edit: Edit;
  templates: Template[];
  setTemplates: (list: Template[]) => boolean;
  notify: (message: string) => void;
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

function TemplateGroup(props: Props) {
  const { post, edit, templates, setTemplates, notify } = props;
  const [name, setName] = useState("");
  const custom = templates.find((t) => t.id === post.template),
    builtIn = themes.find((t) => t.id === post.template) ?? themes[0];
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
      <label>
        Template
        <select
          value={custom?.id ?? builtIn.id}
          onChange={(e) => {
            const id = e.target.value,
              theme = themes.find((t) => t.id === id),
              design = theme
                ? themeDesign(theme)
                : templates.find((t) => t.id === id)!.design;
            edit((p) => ({ ...p, ...design, template: id }));
          }}
        >
          <optgroup label="Built in">
            {themes.map((t) => (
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
            add(`${custom?.name ?? builtIn.name} copy`, designOf(post))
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
                  edit((p) => ({ ...p, template: "paper" }));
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

export function StylePanel(props: Props) {
  const { post, edit, templates } = props,
    { marker, texture } = post;
  const defaults =
    templates.find((t) => t.id === post.template)?.design ??
    themeDesign(themes.find((t) => t.id === post.template) ?? themes[0]);
  const set = (patch: Partial<Post>) =>
    edit((p) => ({ ...p, ...patch }), String(Object.keys(patch)));
  const mark = (patch: Partial<Post["marker"]>) =>
    edit(
      (p) => ({ ...p, marker: { ...p.marker, ...patch } }),
      "marker" + Object.keys(patch),
    );
  const aligned = post.styles.title.align;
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
          sectionKeys.every((k) => post.styles[k].align === aligned)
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
      <SectionGroup title="Headline" id="title" {...section} />
      <SectionGroup title="Introduction" id="intro" {...section} />
      <SectionGroup title="Body" id="body" {...section} />
      <EmphasisGroup {...section} />
      <SectionGroup title="Closing line" id="closing" {...section} />
      <SectionGroup title="Signature" id="handle" {...section} />
      <Group
        title="Spacing"
        onReset={() =>
          set({
            padX: defaults.padX,
            padY: defaults.padY,
            offsetY: defaults.offsetY,
            paragraphGap: defaults.paragraphGap,
          })
        }
      >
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
