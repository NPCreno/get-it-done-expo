import { api, apiData, qs } from "@/lib/api/client";

export type TaskStatus = "Pending" | "Complete" | "Overdue";
export type TaskPriority = "Low" | "Medium" | "High";

export type Subtask = {
  taskSubInstance_id: string;
  title: string;
  status: TaskStatus;
  createdAt: string;
};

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
  subInstances?: Subtask[];
  /** False when only the project owner or creator may delete it. */
  can_delete?: boolean;
};

/**
 * BUG-10 (web design B): with `repeats=series` the project list sends one row per
 * repeating task (today's copy, else the next one) with this block.
 */
export type RepeatInfo = {
  template_id: string;
  every: RepeatEvery;
  /** Week: weekday names (Monday…), else null. */
  days: string[] | null;
  /** Month: day of the month, else null. */
  month_day: number | null;
  /** Local YYYY-MM-DD of this row's copy. */
  occurrence_date: string;
  due_today: boolean;
  done_today: boolean;
  next_date: string | null;
  missed: { task_id: string; date: string }[];
};

export type RepeatEvery = "Day" | "Week" | "Month";
export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;

export type ProjectTask = Omit<Task, "project_title" | "template_id"> & {
  project_id: string;
  repeat?: RepeatInfo | null;
};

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

/**
 * Raw array, no envelope. `repeats=series` folds each repeating task into one
 * row with a `repeat` block (the web does the same), so a daily task doesn't
 * fill the list with a month of copies.
 */
export function getTasksByProject(projectId: string, start: Date, end: Date, tz?: string) {
  return api<ProjectTask[]>(
    "GET",
    `/tasks/getTasksByProj/${enc(projectId)}${qs({
      startDate: start.toISOString(),
      endDate: end.toISOString(),
      repeats: "series",
      tz,
    })}`,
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
  /** Repeating task (a template the server expands 31 days ahead). */
  repeat?: {
    every: RepeatEvery;
    /** Week only: at least one weekday name. */
    days?: string[];
    /** ISO, local midnight of the first day. */
    start: string;
    /** ISO, local midnight of the last day; none = no end. */
    end?: string;
  };
};

/** A plain task comes back with `task_id`, a repeating one with `taskTemplate_id`. */
export type CreatedTask = { task_id?: string; taskTemplate_id?: string };

export function createTask(t: NewTask) {
  const { repeat, ...rest } = t;
  if (!repeat) {
    return apiData<CreatedTask>("POST", "/tasks/create", { ...rest, status: "Pending", isRecurring: false });
  }
  return apiData<CreatedTask>("POST", "/tasks/create", {
    title: rest.title,
    description: rest.description,
    priority: rest.priority,
    project_id: rest.project_id,
    status: "Pending",
    isRecurring: true,
    repeat_every: repeat.every,
    ...(repeat.every === "Week" ? { repeat_days: repeat.days } : {}),
    start_date: repeat.start,
    ...(repeat.end ? { end_date: repeat.end } : {}),
  });
}

export type TaskChanges = {
  title?: string;
  description?: string | null;
  priority?: TaskPriority;
  due_date?: string | null;
};

/** Only the fields sent change; null clears. */
export function updateTask(taskId: string, changes: TaskChanges) {
  return apiData<unknown>("PATCH", `/tasks/${enc(taskId)}`, changes);
}

/** Moves a task to another project (its creator only; not for repeating copies). */
export function moveTask(taskId: string, projectId: string) {
  return apiData<unknown>("PATCH", `/tasks/${enc(taskId)}/position`, { projectId });
}

/** Creates subtasks in the given order. The server may save only some of them. */
export function createSubtasks(taskId: string, rows: { title: string; done: boolean }[]) {
  return apiData<Subtask[]>(
    "POST",
    "/tasks/bulk-create-subtasks",
    rows.map((r) => ({ task_id: taskId, title: r.title, status: r.done ? "Complete" : "Pending" })),
  );
}

export function setSubtaskStatus(id: string, status: TaskStatus) {
  return api<unknown>("PATCH", `/tasks/update-subtask-status/${enc(id)}/status/${status}`);
}

export function deleteSubtask(id: string) {
  return apiData<unknown>("DELETE", `/tasks/subTask/${enc(id)}`);
}

/** "This and every repeat": deletes the template and its open copies. */
export function deleteRecurring(templateId: string) {
  return apiData<unknown>("DELETE", `/tasks/deleteRecurringTasks/${enc(templateId)}`);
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
