/** Local-day helpers. Every API call that counts days sends the device zone. */

/**
 * The device's IANA time zone for the API. The backend only accepts IANA
 * names ("Asia/Manila", "UTC"). Emulators and some phones report "GMT" or an
 * abbreviation, so fall back to an Etc/GMT zone from the current offset.
 */
export function deviceTz(): string {
  let tz: string | undefined;
  try {
    tz = Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
  } catch {
    tz = undefined;
  }
  if (tz && (tz === "UTC" || tz.includes("/")) && tz !== "Etc/Unknown") return tz;
  return offsetZone(new Date().getTimezoneOffset());
}

/** getTimezoneOffset() minutes to an IANA zone. Etc/GMT signs are reversed. */
export function offsetZone(offsetMin: number): string {
  if (offsetMin === 0 || offsetMin % 60 !== 0) return "UTC";
  const hours = offsetMin / 60; // UTC+8 gives -480 min, so -8
  return `Etc/GMT${hours > 0 ? "+" : "-"}${Math.abs(hours)}`;
}

export function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function endOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(23, 59, 59, 999);
  return x;
}

export function addDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

export function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

const pad = (n: number) => String(n).padStart(2, "0");

/** YYYY-MM-DD in local time. */
export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Monday of the week that holds d. */
export function startOfWeek(d: Date): Date {
  const x = startOfDay(d);
  const back = (x.getDay() + 6) % 7;
  return addDays(x, -back);
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export const weekdayShort = (d: Date) => WEEKDAYS[d.getDay()];
export const monthYear = (d: Date) => `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
export const monthShort = (d: Date) => MONTHS[d.getMonth()].slice(0, 3);

/** "9:30" style; "" when the time is midnight (date-only tasks). */
export function timeLabel(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  if (d.getHours() === 0 && d.getMinutes() === 0) return "";
  return `${d.getHours()}:${pad(d.getMinutes())}`;
}

/** Date-only tasks (local midnight) are late from the next day; timed ones from their time. */
export function isLateDue(iso: string | null, now = new Date()): boolean {
  if (!iso) return false;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return false;
  const dateOnly = d.getHours() === 0 && d.getMinutes() === 0;
  return dateOnly ? d.getTime() < startOfDay(now).getTime() : d.getTime() < now.getTime();
}

/** "Today", "Tomorrow", "Fri", "Dec 3", plus the time when there is one. */
export function dueLabel(iso: string | null, now = new Date()): string {
  if (!iso) return "No date";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const days = Math.round((startOfDay(d).getTime() - startOfDay(now).getTime()) / 86_400_000);
  const day =
    days === 0
      ? "Today"
      : days === 1
        ? "Tomorrow"
        : days === -1
          ? "Yesterday"
          : days > 1 && days < 7
            ? weekdayShort(d)
            : `${monthShort(d)} ${d.getDate()}`;
  const t = timeLabel(iso);
  return t ? `${day} ${t}` : day;
}
