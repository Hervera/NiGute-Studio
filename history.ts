import { useCallback, useReducer } from "react";

const LIMIT = 100,
  PAUSE = 700;
export type History<T> = {
  past: T[];
  now: T;
  future: T[];
  tag: string;
  at: number;
};
export type Action<T> =
  | { type: "edit"; change: (now: T) => T; tag: string; at: number }
  | { type: "undo" }
  | { type: "redo" };

/** Rapid edits with the same tag, such as a slider drag, undo as one step. */
export function historyReducer<T>(h: History<T>, a: Action<T>): History<T> {
  if (a.type === "undo") {
    if (!h.past.length) return h;
    return {
      past: h.past.slice(0, -1),
      now: h.past.at(-1)!,
      future: [h.now, ...h.future],
      tag: "",
      at: 0,
    };
  }
  if (a.type === "redo") {
    if (!h.future.length) return h;
    return {
      past: [...h.past, h.now],
      now: h.future[0],
      future: h.future.slice(1),
      tag: "",
      at: 0,
    };
  }
  const now = a.change(h.now);
  if (now === h.now) return h;
  const merge = a.tag !== "" && a.tag === h.tag && a.at - h.at < PAUSE;
  return {
    past: merge ? h.past : [...h.past, h.now].slice(-LIMIT),
    now,
    future: [],
    tag: a.tag,
    at: a.at,
  };
}
export function useHistory<T>(load: () => T) {
  const [h, send] = useReducer(historyReducer<T>, null, () => ({
    past: [],
    now: load(),
    future: [],
    tag: "",
    at: 0,
  }));
  const edit = useCallback(
    (change: (now: T) => T, tag = "") =>
      send({ type: "edit", change, tag, at: Date.now() }),
    [],
  );
  const undo = useCallback(() => send({ type: "undo" }), []);
  const redo = useCallback(() => send({ type: "redo" }), []);
  return {
    value: h.now,
    edit,
    undo,
    redo,
    canUndo: h.past.length > 0,
    canRedo: h.future.length > 0,
  };
}
