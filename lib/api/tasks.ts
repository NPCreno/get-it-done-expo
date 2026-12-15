import { api, apiData, qs } from "@/lib/api/client";

export type TaskStatus = "Pending" | "Complete" | "Overdue";
export type TaskPriority = "Low" | "Medium" | "High";

/** getTasksByUser row (fields the app reads). */
export type Task = {
  task_id: string;
  title: string;
  description: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  due_date: string | null;
  project_id: string | null;
  project_title: string | null;
  template_id: string | null;
  completedAt?: string | null;
};

export type ProjectTask = Omit<Task, "project_title" | "template_id"> & { project_id: string };

export type Streak = {
  count: number;
  longest?: number;
  isLongest?: boolean;
  nextMilestone?: number | null;
};

export type TodayView = {
  date: string;
  doneToday: { task_id: string; title: string; completedAt: string }[];
  doneCount: number;
  plannedCount: number;
  leftToday: { task_id: string; title: string; due_date: string; recurring: boolean }[];
};

export type TrendPoint = { date: string; day: string; completed: number };
export type Distribution = { title: string; value: number; fill: string };

const enc = encodeURIComponent;

/**
 * My tasks for a window. The server also sends undated and overdue tasks
 * (any due date before the window), so callers filter for their view.
 */
export function getTasksByUser(userId: string, start: Date, end: Date) {
  return apiData<Task[]>(
    "GET",
    `/tasks/getTasksByUser/${enc(userId)}${qs({ startDate: start.toISOString(), endDate: end.toISOString() })}`,
  );
}

/** Raw array, no envelope. */
export function getTasksByProject(projectId: string, start: Date, end: Date) {
  return api<ProjectTask[]>(
    "GET",
    `/tasks/getTasksByProj/${enc(projectId)}${qs({ startDate: start.toISOString(), endDate: end.toISOString() })}`,
  );
}

export function setTaskStatus(taskId: string, status: TaskStatus) {
  return apiData<unknown>("PATCH", `/tasks/update-task-status/${enc(taskId)}/status/${status}`);
}

export function getStreak(userId: string, tz?: string) {
  return apiData<Streak>("GET", `/tasks/streak/${enc(userId)}${qs({ tz })}`);
}

export function getToday(userId: string, tz?: string) {
  return apiData<TodayView>("GET", `/tasks/today/${enc(userId)}${qs({ tz })}`);
}

/** start/end are local YYYY-MM-DD days. */
export function getCompletionTrend(userId: string, start: string, end: string, tz?: string) {
  return apiData<TrendPoint[]>(
    "GET",
    `/tasks/completion-trend/${enc(userId)}${qs({ startDate: start, endDate: end, tz })}`,
  );
}

/** month is 1 to 12. */
export function getDistribution(userId: string, month: number, year: number, tz?: string) {
  return apiData<Distribution[]>(
    "GET",
    `/tasks/task-distribution/${enc(userId)}${qs({ month, year, tz })}`,
  );
}

export type NewTask = {
  title: string;
  description?: string;
  priority: TaskPriority;
  project_id?: string;
  /** ISO; local midnight for a date-only task. */
  due_date?: string;
};

export function createTask(t: NewTask) {
  return apiData<unknown>("POST", "/tasks/create", { ...t, status: "Pending", isRecurring: false });
}

/** Soft delete (the web's Delete). */
export function deleteTask(taskId: string) {
  return apiData<unknown>("DELETE", `/tasks/${enc(taskId)}`);
}

export type ProjectListItem = {
  project_id: string;
  title: string | null;
  color: string | null;
  task_count: number;
  task_completed: number;
};

/** Projects I own (envelope). */
export function getProjects(userId: string) {
  return apiData<ProjectListItem[]>("GET", `/projects/getAll/${enc(userId)}`);
}

export type MonthView = {
  month: string;
  days: { date: string; count: number }[];
  total: number;
  activeDays: number;
  bestDay: { date: string; count: number } | null;
};

/** month is "YYYY-MM", never in the future. */
export function getMonth(userId: string, month: string, tz?: string) {
  return apiData<MonthView>("GET", `/tasks/month/${enc(userId)}${qs({ month, tz })}`);
}
