import { WEEKDAYS, type NewTask, type RepeatEvery, type Subtask, type Task, type TaskPriority } from "@/lib/api/tasks";
import { addDays, dueLabel, monthShort, startOfDay, weekdayShort } from "@/lib/dates";

/*
 * What the task editor holds while you type, and how it becomes API calls.
 * Pure: no React, no network. Limits are the API's (API_CONTRACT.limits).
 */

export const TITLE_MIN = 2;
export const TITLE_MAX = 100;
export const NOTE_MAX = 500;
export const MAX_TIMES = 365;

export type Repeat = "never" | RepeatEvery;
export type Ends = { kind: "never" } | { kind: "date"; date: Date } | { kind: "count"; times: number };
export type DraftSubtask = {
  /** Stable list key. */
  key: string;
  /** Server id; missing until it is saved. */
  id?: string;
  title: string;
  done: boolean;
};

export type TaskDraft = {
  title: string;
  note: string;
  /** Local midnight of the due day; null = no date. */
  day: Date | null;
  time: { h: number; m: number } | null;
  projectId?: string;
  /** null = not chosen (saved as Medium, the API has no "none"). */
  priority: TaskPriority | null;
  repeat: Repeat;
  days: string[];
  ends: Ends;
  subtasks: DraftSubtask[];
};

export const REPEAT_LABEL: Record<Repeat, string> = {
  never: "Never",
  Day: "Daily",
  Week: "Weekly",
  Month: "Monthly",
};
export const REPEATS: Repeat[] = ["never", "Day", "Week", "Month"];

/** Weekday name of a date, Monday-first names as the API wants. */
export const weekdayOf = (d: Date): string => WEEKDAYS[(d.getDay() + 6) % 7];

export function newDraft(projectId?: string, repeat: Repeat = "never", now = new Date()): TaskDraft {
  return {
    title: "",
    note: "",
    day: startOfDay(now),
    time: null,
    projectId,
    priority: null,
    repeat,
    days: [weekdayOf(now)],
    ends: { kind: "never" },
    subtasks: [],
  };
}

/** Fields of a saved task the editor reads. */
export type EditableTask = Pick<Task, "task_id" | "title" | "description" | "priority" | "due_date" | "project_id"> & {
  subInstances?: Subtask[];
};

export function draftFromTask(t: EditableTask, order: string[] = []): TaskDraft {
  const due = t.due_date ? new Date(t.due_date) : null;
  const timed = !!due && (due.getHours() !== 0 || due.getMinutes() !== 0);
  return {
    ...newDraft(t.project_id ?? undefined),
    title: t.title,
    note: t.description ?? "",
    day: due ? startOfDay(due) : null,
    time: due && timed ? { h: due.getHours(), m: due.getMinutes() } : null,
    priority: t.priority,
    subtasks: sortSubtasks(t.subInstances ?? [], order).map((s) => ({
      key: s.taskSubInstance_id,
      id: s.taskSubInstance_id,
      title: s.title,
      done: s.status === "Complete",
    })),
  };
}

/** The order kept on this device first, then the server's (oldest first). */
export function sortSubtasks(rows: Subtask[], order: string[]): Subtask[] {
  const at = new Map(order.map((id, i) => [id, i]));
  const rank = (s: Subtask) => at.get(s.taskSubInstance_id) ?? Number.MAX_SAFE_INTEGER;
  return [...rows].sort(
    (a, b) => rank(a) - rank(b) || new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );
}

export function dueDate(d: Pick<TaskDraft, "day" | "time">): Date | null {
  if (!d.day) return null;
  const x = new Date(d.day);
  if (d.time) x.setHours(d.time.h, d.time.m, 0, 0);
  return x;
}

/** "Today", "Tomorrow · 9:00", "No date". */
export function whenLabel(d: Pick<TaskDraft, "day" | "time">): string {
  if (!d.day) return "No date";
  const day = dueLabel(d.day.toISOString());
  return d.time ? `${day} · ${d.time.h}:${String(d.time.m).padStart(2, "0")}` : day;
}

export function titleError(title: string): string | null {
  const n = title.trim().length;
  if (n === 0) return "Give it a name";
  if (n < TITLE_MIN) return `Use at least ${TITLE_MIN} characters`;
  return null;
}

/* ---- Repeats: the server's rules (src/task/recurrence-dates.ts) on local days ---- */

const lastDay = (y: number, mo: number) => new Date(y, mo + 1, 0).getDate();

/** Repeat dates from `start`, up to `until` (inclusive) or `max` of them. */
export function repeatDates(
  start: Date,
  every: RepeatEvery,
  days: string[],
  stop: { until?: Date; max: number },
): Date[] {
  const out: Date[] = [];
  const first = startOfDay(start);
  const end = stop.until ? startOfDay(stop.until).getTime() : Infinity;
  if (every === "Week" && !days.some((d) => (WEEKDAYS as readonly string[]).includes(d))) return out;
  for (let i = 0; out.length < stop.max; i++) {
    let d: Date;
    if (every === "Month") {
      const y = first.getFullYear();
      const mo = first.getMonth() + i;
      const inMonth = new Date(y, mo, 1);
      d = new Date(y, mo, Math.min(first.getDate(), lastDay(inMonth.getFullYear(), inMonth.getMonth())));
    } else {
      d = addDays(first, i);
    }
    if (d.getTime() > end) break;
    if (every === "Week" && !days.includes(weekdayOf(d))) continue;
    out.push(d);
  }
  return out;
}

/** Last day of the repeat, or undefined for no end. "After N times" becomes a date: the API only knows dates. */
export function repeatEnd(d: TaskDraft): Date | undefined {
  if (d.repeat === "never" || d.ends.kind === "never") return undefined;
  if (d.ends.kind === "date") return startOfDay(d.ends.date);
  return repeatDates(d.day ?? new Date(), d.repeat, d.days, { max: d.ends.times }).at(-1);
}

export const longDay = (d: Date, now = new Date()) =>
  `${weekdayShort(d)} ${d.getDate()} ${monthShort(d)}${d.getFullYear() === now.getFullYear() ? "" : ` ${d.getFullYear()}`}`;

function ordinal(n: number): string {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return `${n}${n % 10 === 1 ? "st" : n % 10 === 2 ? "nd" : n % 10 === 3 ? "rd" : "th"}`;
}

/** "Every Wed until Sun 31 Jan · 6 times". */
export function repeatSummary(d: TaskDraft): string {
  if (d.repeat === "never") return "Doesn’t repeat";
  const start = d.day ?? startOfDay(new Date());
  const chosen = WEEKDAYS.filter((w) => d.days.includes(w)).map((w) => w.slice(0, 3));
  if (d.repeat === "Week" && chosen.length === 0) return "Pick at least one day";
  const base =
    d.repeat === "Day"
      ? "Every day"
      : d.repeat === "Week"
        ? `Every ${chosen.join(", ")}`
        : `Every month on the ${ordinal(start.getDate())}`;
  const end = repeatEnd(d);
  if (!end) return `${base}, no end date`;
  const n = repeatDates(start, d.repeat, d.days, { until: end, max: 1000 }).length;
  if (n === 0) return "Ends before it starts";
  return `${base} until ${longDay(end)} · ${n >= 1000 ? "1000+" : n} ${n === 1 ? "time" : "times"}`;
}

export function endsLabel(d: TaskDraft): string {
  if (d.ends.kind === "never") return "Never";
  if (d.ends.kind === "date") return longDay(d.ends.date);
  return `After ${d.ends.times} ${d.ends.times === 1 ? "time" : "times"}`;
}

/** Why the repeat can't be saved, if it can't. */
export function repeatError(d: TaskDraft): string | null {
  if (d.repeat === "never") return null;
  if (d.repeat === "Week" && d.days.length === 0) return "Pick at least one day for the weekly repeat.";
  const end = repeatEnd(d);
  if (end && repeatDates(d.day ?? new Date(), d.repeat, d.days, { until: end, max: 1 }).length === 0) {
    return "The repeat ends before it starts.";
  }
  return null;
}

export function toNewTask(d: TaskDraft): NewTask {
  const base = {
    title: d.title.trim(),
    description: d.note.trim() || undefined,
    project_id: d.projectId,
  };
  if (d.repeat === "never") {
    return { ...base, priority: d.priority ?? "Medium", due_date: dueDate(d)?.toISOString() };
  }
  return {
    ...base,
    priority: "Medium", // The server ignores priority on repeats.
    repeat: {
      every: d.repeat,
      days: d.repeat === "Week" ? WEEKDAYS.filter((w) => d.days.includes(w)) : undefined,
      start: (d.day ?? startOfDay(new Date())).toISOString(),
      end: repeatEnd(d)?.toISOString(),
    },
  };
}

/** Something would be lost by closing. */
export function isDirty(d: TaskDraft, base: TaskDraft, editing: boolean): boolean {
  if (editing) return JSON.stringify(d) !== JSON.stringify(base);
  return !!d.title.trim() || !!d.note.trim() || d.subtasks.length > 0;
}
