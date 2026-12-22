import type { ProjectTask, RepeatInfo, Task } from "@/lib/api/tasks";
import { endOfDay, startOfDay } from "@/lib/dates";

/*
 * Repeating tasks, the web's BUG-10 design B ("Own section"): one row per
 * repeating task, in a Repeating section of its own, never a month of copies
 * in the lists. Rules ported from get-it-done-FE src/lib/repeating.ts.
 */

/** Missed copies older than this are not shown (same as the web). */
export const MISSED_DAYS = 7;
/** Rows before "Show N more repeating". */
export const REPEAT_PREVIEW = 3;

/** What a repeating row needs to draw. */
export type RepeatRowInfo = {
  /** "Daily", "Weekly · Wed", "Mon, Thu", "Weekdays", "Monthly · 15th", or "Repeats". */
  badge: string;
  /** "Today", "Done · Next Wed 23", "Next Thu 17", "No more repeats". */
  when: string;
  /** Draw `when` in the accent (due today, open). */
  accent: boolean;
  /** Today's copy exists: the check is live. */
  dueToday: boolean;
  missed: number;
  templateId: string;
};

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const WEEK_ORDER = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;
const SHORT: Record<string, string> = {
  Monday: "Mon",
  Tuesday: "Tue",
  Wednesday: "Wed",
  Thursday: "Thu",
  Friday: "Fri",
  Saturday: "Sat",
  Sunday: "Sun",
};

function ordinal(n: number): string {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return `${n}${({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th"}`;
}

/** "Thu 17" from a local YYYY-MM-DD. */
export function dayLabel(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const at = new Date(Date.UTC(y, m - 1, d));
  return `${WEEKDAYS[at.getUTCDay()]} ${d}`;
}

export function repeatBadge(r: Pick<RepeatInfo, "every" | "days" | "month_day">): string {
  if (r.every === "Day") return "Daily";
  if (r.every === "Month") return r.month_day ? `Monthly · ${ordinal(r.month_day)}` : "Monthly";
  const set = new Set(r.days ?? []);
  const days = WEEK_ORDER.filter((d) => set.has(d));
  if (days.length === 7) return "Daily";
  if (days.length === 5 && !set.has("Saturday") && !set.has("Sunday")) return "Weekdays";
  if (days.length === 1) return `Weekly · ${SHORT[days[0]]}`;
  if (days.length === 0) return "Weekly";
  return days.map((d) => SHORT[d]).join(", ");
}

/** A project series row (getTasksByProj?repeats=series). */
export function projectRepeatInfo(t: ProjectTask & { repeat: RepeatInfo }): RepeatRowInfo {
  const r = t.repeat;
  const done = r.due_today && t.status === "Complete";
  const open = r.due_today && t.status !== "Complete";
  const when = open
    ? "Today"
    : done
      ? r.next_date
        ? `Done · Next ${dayLabel(r.next_date)}`
        : "Done"
      : r.next_date === null
        ? "No more repeats"
        : `Next ${dayLabel(r.occurrence_date)}`;
  return {
    badge: repeatBadge(r),
    when,
    accent: open,
    dueToday: r.due_today,
    missed: r.missed.length,
    templateId: r.template_id,
  };
}

/** Today's copy first, then done today, then not due (soonest first). */
export function sortSeries<T extends { status: string; title: string; info: RepeatRowInfo; sortKey: string }>(rows: T[]): T[] {
  const rank = (t: T) => (t.info.dueToday && t.status !== "Complete" ? 0 : t.info.dueToday ? 1 : 2);
  return [...rows].sort((a, b) => rank(a) - rank(b) || (a.sortKey < b.sortKey ? -1 : a.sortKey > b.sortKey ? 1 : 0) || a.title.localeCompare(b.title));
}

const pad = (n: number) => String(n).padStart(2, "0");
const localKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/**
 * My-tasks rows (getTasksByUser) carry only `template_id`, so fold the copies
 * here: per template, today's copy if any, else the next one. Open copies from
 * the last 7 days count as missed.
 */
export function foldUserSeries(rows: Task[], now = new Date()) {
  const plain: Task[] = [];
  const byTemplate = new Map<string, Task[]>();
  for (const t of rows) {
    if (t.template_id) {
      const list = byTemplate.get(t.template_id) ?? [];
      list.push(t);
      byTemplate.set(t.template_id, list);
    } else plain.push(t);
  }
  const start = startOfDay(now).getTime();
  const end = endOfDay(now).getTime();
  const missedFrom = start - MISSED_DAYS * 86_400_000;
  const series: { task: Task; info: RepeatRowInfo; status: string; title: string; sortKey: string }[] = [];
  for (const [templateId, copies] of byTemplate) {
    const due = (t: Task) => (t.due_date ? new Date(t.due_date).getTime() : NaN);
    const today = copies.find((t) => due(t) >= start && due(t) <= end);
    const next = copies
      .filter((t) => due(t) > end)
      .sort((a, b) => due(a) - due(b))[0];
    const missed = copies.filter((t) => t.status !== "Complete" && due(t) < start && due(t) >= missedFrom).length;
    const pick = today ?? next;
    if (!pick) continue; // Only old copies left: the repeat has ended.
    const open = !!today && today.status !== "Complete";
    const nextLabel = next?.due_date ? `Next ${dayLabel(localKey(new Date(next.due_date)))}` : null;
    const when = open
      ? "Today"
      : today
        ? nextLabel
          ? `Done · ${nextLabel}`
          : "Done"
        : (nextLabel ?? "No more repeats");
    series.push({
      task: pick,
      status: pick.status,
      title: pick.title,
      sortKey: pick.due_date ?? "",
      info: { badge: "Repeats", when, accent: open, dueToday: !!today, missed, templateId },
    });
  }
  return { plain, series: sortSeries(series) };
}

/** "1 due today · 4 total" or "None yet". */
export function repeatCounts(rows: { status: string; info: RepeatRowInfo }[]): string {
  if (rows.length === 0) return "None yet";
  const due = rows.filter((r) => r.info.dueToday && r.status !== "Complete").length;
  return `${due} due today · ${rows.length} total`;
}
