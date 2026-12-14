import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";

/** Widget ids, sizes and the saved layout (kept on this device). */
export type WidgetId =
  | "streak"
  | "done"
  | "tasks"
  | "trend"
  | "focus"
  | "byProject"
  | "wins"
  | "board"
  | "calendar"
  | "note";

export type WidgetSize = "small" | "wide";

export type WidgetSlot = { id: WidgetId; size: WidgetSize };

export type WidgetInfo = {
  name: string;
  about: string;
  sizes: WidgetSize[];
  /** Marked Pro in the catalog. Everyone gets Pro limits while the app is free. */
  pro?: boolean;
};

export const WIDGETS: Record<WidgetId, WidgetInfo> = {
  tasks: { name: "Today’s tasks", about: "Top 4 for the chosen day. Check off in place.", sizes: ["wide"] },
  streak: { name: "Streak", about: "Days in a row with at least one task done.", sizes: ["small"] },
  done: { name: "Done today", about: "A quick ring for the chosen day.", sizes: ["small"] },
  trend: { name: "Completion trend", about: "Week or month. Today’s bar in accent.", sizes: ["wide"] },
  focus: { name: "Focus timer", about: "Keeps running when the app is closed.", sizes: ["small"] },
  byProject: { name: "By project", about: "Share of done tasks by project this month.", sizes: ["small"] },
  wins: { name: "Wins", about: "Tasks you finished today.", sizes: ["wide"] },
  board: { name: "Board", about: "Your busiest project board.", sizes: ["wide"], pro: true },
  calendar: { name: "Month calendar", about: "Done tasks per day. Tap a day to open it.", sizes: ["wide"] },
  note: { name: "Note", about: "Free text, kept on this phone.", sizes: ["small", "wide"] },
};

export const DEFAULT_LAYOUT: WidgetSlot[] = [
  { id: "streak", size: "small" },
  { id: "done", size: "small" },
  { id: "tasks", size: "wide" },
  { id: "trend", size: "wide" },
  { id: "focus", size: "small" },
  { id: "byProject", size: "small" },
  { id: "wins", size: "wide" },
  { id: "board", size: "wide" },
  { id: "note", size: "wide" },
];

const KEY = "gid.widgets.v1";

/** Drops unknown ids, repeats and sizes a widget can't take. */
function clean(raw: unknown): WidgetSlot[] | null {
  if (!Array.isArray(raw)) return null;
  const seen = new Set<string>();
  const out: WidgetSlot[] = [];
  for (const r of raw) {
    const id = (r as WidgetSlot)?.id;
    const info = WIDGETS[id as WidgetId];
    if (!info || seen.has(id)) continue;
    seen.add(id);
    const size = info.sizes.includes((r as WidgetSlot).size) ? (r as WidgetSlot).size : info.sizes[0];
    out.push({ id, size });
  }
  return out;
}

type LayoutState = {
  slots: WidgetSlot[];
  editing: boolean;
  loaded: boolean;
  load: () => Promise<void>;
  setEditing: (v: boolean) => void;
  move: (from: number, to: number) => void;
  remove: (id: WidgetId) => void;
  add: (id: WidgetId) => void;
  setSize: (id: WidgetId, size: WidgetSize) => void;
  reset: () => void;
};

const save = (slots: WidgetSlot[]) => void AsyncStorage.setItem(KEY, JSON.stringify(slots));

export const useWidgetLayout = create<LayoutState>((set, get) => ({
  slots: DEFAULT_LAYOUT,
  editing: false,
  loaded: false,
  load: async () => {
    if (get().loaded) return;
    try {
      const raw = await AsyncStorage.getItem(KEY);
      const slots = raw ? clean(JSON.parse(raw)) : null;
      set({ slots: slots ?? DEFAULT_LAYOUT, loaded: true });
    } catch {
      set({ loaded: true });
    }
  },
  setEditing: (editing) => set({ editing }),
  move: (from, to) => {
    const slots = [...get().slots];
    if (from < 0 || from >= slots.length) return;
    const clamped = Math.max(0, Math.min(slots.length - 1, to));
    const [it] = slots.splice(from, 1);
    slots.splice(clamped, 0, it);
    set({ slots });
    save(slots);
  },
  remove: (id) => {
    const slots = get().slots.filter((s) => s.id !== id);
    set({ slots });
    save(slots);
  },
  add: (id) => {
    if (get().slots.some((s) => s.id === id)) return;
    const slots = [...get().slots, { id, size: WIDGETS[id].sizes[0] }];
    set({ slots });
    save(slots);
  },
  setSize: (id, size) => {
    if (!WIDGETS[id].sizes.includes(size)) return;
    const slots = get().slots.map((s) => (s.id === id ? { ...s, size } : s));
    set({ slots });
    save(slots);
  },
  reset: () => {
    set({ slots: DEFAULT_LAYOUT });
    save(DEFAULT_LAYOUT);
  },
}));
