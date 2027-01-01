import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { AlignCenter, AlignLeft, AlignRight, RotateCcw } from "lucide-react";
import type { Align } from "../model/post.ts";

// Remembers which groups are open while switching between the tabs.
const open = new Set<string>();
export function Group(props: {
  title: string;
  onReset?: () => void;
  children: ReactNode;
}) {
  const { title, onReset, children } = props;
  return (
    <details
      className="group"
      open={open.has(title)}
      onToggle={(e) =>
        e.currentTarget.open ? open.add(title) : open.delete(title)
      }
    >
      <summary>{title}</summary>
      {children}
      {onReset && (
        <button className="reset" onClick={onReset}>
          <RotateCcw />
          Reset {title.toLowerCase()}
        </button>
      )}
    </details>
  );
}

export function NumberField(props: {
  label: string;
  value: number;
  range: readonly [number, number];
  step?: number;
  unit?: string;
  /** Explains a typed value above the maximum, which is not applied. */
  limitNote?: (max: number) => string;
  onChange: (value: number) => void;
}) {
  const { label, value, range, step = 1, unit, limitNote, onChange } = props,
    [min, max] = range;
  const [text, setText] = useState(String(value)),
    [note, setNote] = useState("");
  useEffect(() => {
    // Leave half-typed values such as "1." alone.
    setText((t) => (t !== "" && Number(t) === value ? t : String(value)));
  }, [value]);
  const name = unit ? `${label} (${unit})` : label;
  return (
    <div className="number">
      <span>{name}</span>
      <input
        type="number"
        aria-label={name}
        min={min}
        max={max}
        step={step}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          const n = e.target.valueAsNumber;
          // Stays after leaving the field, which goes back to an allowed value.
          setNote((n > max && limitNote?.(max)) || "");
          if (n >= min && n <= max) onChange(n);
        }}
        onBlur={() => {
          const n = parseFloat(text),
            valid = Number.isFinite(n)
              ? Math.min(max, Math.max(min, n))
              : value;
          setText(String(valid));
          if (valid !== value) onChange(valid);
        }}
      />
      <input
        type="range"
        aria-label={`${name} slider`}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => {
          setNote("");
          onChange(+e.target.value);
        }}
      />
      {note && <small role="alert">{note}</small>}
    </div>
  );
}

export function ColorField(props: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const { label, value, onChange } = props;
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  return (
    <div className="color">
      <span>{label}</span>
      <input
        type="color"
        aria-label={`${label} picker`}
        value={value.toLowerCase()}
        onChange={(e) => onChange(e.target.value.toUpperCase())}
      />
      <input
        aria-label={`${label} HEX`}
        value={text}
        maxLength={7}
        spellCheck={false}
        onChange={(e) => {
          setText(e.target.value);
          const m = e.target.value.trim().match(/^#?([\da-f]{6})$/i);
          if (m) onChange("#" + m[1].toUpperCase());
        }}
        onBlur={() => {
          const m = text.trim().match(/^#?([\da-f]{3})$/i);
          if (m) onChange("#" + m[1].replace(/./g, "$&$&").toUpperCase());
          else setText(value);
        }}
      />
    </div>
  );
}

export function Toggle(props: {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="check">
      <input
        type="checkbox"
        checked={props.value}
        onChange={(e) => props.onChange(e.target.checked)}
      />
      {props.label}
    </label>
  );
}

const aligns: [Align, string, typeof AlignLeft][] = [
  ["left", "Left", AlignLeft],
  ["center", "Center", AlignCenter],
  ["right", "Right", AlignRight],
];
export function AlignField(props: {
  label: string;
  /** Undefined when sections differ. */
  value: Align | undefined;
  onChange: (value: Align) => void;
}) {
  return (
    <nav role="group" aria-label={props.label}>
      {aligns.map(([value, name, Icon]) => (
        <button
          key={value}
          aria-pressed={value === props.value}
          className={value === props.value ? "on" : ""}
          onClick={() => props.onChange(value)}
        >
          <Icon />
          {name}
        </button>
      ))}
    </nav>
  );
}
