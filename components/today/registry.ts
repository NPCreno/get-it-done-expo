/** Widget ids and sizes. Order and size become editable in checkpoint 5. */
export type WidgetId =
  | "streak"
  | "done"
  | "tasks"
  | "trend"
  | "focus"
  | "byProject"
  | "wins"
  | "board"
  | "note";

export type WidgetSize = "small" | "wide";

export type WidgetSlot = { id: WidgetId; size: WidgetSize };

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
