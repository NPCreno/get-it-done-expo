import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useSession } from "@/lib/auth/session";
import { getProjectsOverview, createProject, type NewProject } from "@/lib/api/projects";
import {
  createSubtasks,
  createTask,
  deleteSubtask,
  deleteTask,
  moveTask,
  setSubtaskStatus,
  updateTask,
  getCompletionTrend,
  getProjects,
  getDistribution,
  getMonth,
  getStreak,
  getTasksByProject,
  getTasksByUser,
  getToday,
  setTaskStatus,
  type NewTask,
  type RepeatInfo,
  type Task,
  type TaskChanges,
  type TaskStatus, deleteRecurring } from "@/lib/api/tasks";
import { ApiError } from "@/lib/api/errors";
import { saveSubtaskOrder } from "@/lib/subtaskOrder";
import { dueDate, type DraftSubtask, type TaskDraft } from "@/lib/taskDraft";
import { addDays, dayKey, deviceTz, endOfDay, isLateDue, startOfDay } from "@/lib/dates";

/** Query keys. Everything that counts days carries the zone. */
export const qk = {
  dayTasks: (uid: string, day: string) => ["tasks", uid, "day", day] as const,
  streak: (uid: string) => ["stats", uid, "streak"] as const,
  today: (uid: string) => ["stats", uid, "today"] as const,
  trend: (uid: string, start: string, end: string) => ["stats", uid, "trend", start, end] as const,
  distribution: (uid: string, month: number, year: number) =>
    ["stats", uid, "distribution", year, month] as const,
  overview: (uid: string) => ["projects", uid, "overview"] as const,
  projectOpen: (uid: string, projectId: string) => ["tasks", uid, "project", projectId] as const,
  list: (uid: string, day: string) => ["tasks", uid, "list", day] as const,
  projects: (uid: string) => ["projects", uid, "mine"] as const,
};

/** How far ahead the Tasks tab looks. */
export const UPCOMING_DAYS = 14;

export function useUserId(): string {
  return useSession((s) => s.user?.user_id ?? "");
}

/**
 * Tasks shown for one local day. The server window also returns undated and
 * overdue tasks: today keeps the open ones ("Any time" and late), other days
 * show only what is due on them.
 */
export function pickDayTasks(rows: Task[], day: Date, isToday: boolean): Task[] {
  const start = startOfDay(day).getTime();
  const end = endOfDay(day).getTime();
  const picked = rows.filter((t) => {
    if (!t.due_date) return isToday && t.status !== "Complete";
    const due = new Date(t.due_date).getTime();
    if (due >= start && due <= end) return true;
    // A missed copy of a repeating task is not carried over (web: "N missed" on its row).
    return isToday && due < start && t.status !== "Complete" && !t.template_id;
  });
  return picked.sort((a, b) => {
    const doneA = a.status === "Complete" ? 1 : 0;
    const doneB = b.status === "Complete" ? 1 : 0;
    if (doneA !== doneB) return doneA - doneB;
    const da = a.due_date ? new Date(a.due_date).getTime() : Number.MAX_SAFE_INTEGER;
    const db = b.due_date ? new Date(b.due_date).getTime() : Number.MAX_SAFE_INTEGER;
    return da - db || a.title.localeCompare(b.title);
  });
}

export function useDayTasks(day: Date, isToday: boolean) {
  const uid = useUserId();
  return useQuery({
    queryKey: qk.dayTasks(uid, dayKey(day)),
    queryFn: () => getTasksByUser(uid, startOfDay(day), endOfDay(day)),
    enabled: !!uid,
    select: (rows) => pickDayTasks(rows, day, isToday),
  });
}

export function useStreak() {
  const uid = useUserId();
  return useQuery({ queryKey: qk.streak(uid), queryFn: () => getStreak(uid, deviceTz()), enabled: !!uid });
}

export function useTodayWins() {
  const uid = useUserId();
  return useQuery({ queryKey: qk.today(uid), queryFn: () => getToday(uid, deviceTz()), enabled: !!uid });
}

export function useTrend(start: string, end: string) {
  const uid = useUserId();
  return useQuery({
    queryKey: qk.trend(uid, start, end),
    queryFn: () => getCompletionTrend(uid, start, end, deviceTz()),
    enabled: !!uid,
  });
}

export function useDistribution(month: number, year: number) {
  const uid = useUserId();
  return useQuery({
    queryKey: qk.distribution(uid, month, year),
    queryFn: () => getDistribution(uid, month, year, deviceTz()),
    enabled: !!uid,
  });
}

export function useProjectsOverview() {
  const uid = useUserId();
  return useQuery({ queryKey: qk.overview(uid), queryFn: () => getProjectsOverview(deviceTz()), enabled: !!uid });
}

/** Open tasks of one project, soonest due first. The window is wide on purpose. */
export function useProjectOpenTasks(projectId: string | undefined) {
  const uid = useUserId();
  return useQuery({
    queryKey: qk.projectOpen(uid, projectId ?? ""),
    queryFn: () => {
      const now = new Date();
      return getTasksByProject(projectId!, addDays(now, -365), addDays(now, 365), deviceTz());
    },
    enabled: !!uid && !!projectId,
    select: (rows) =>
      rows
        // A repeating row that isn't due today is its next copy: not open work yet.
        .filter((t) => t.status !== "Complete" && !(t.repeat && !t.repeat.due_today))
        .sort((a, b) => {
          const da = a.due_date ? new Date(a.due_date).getTime() : Number.MAX_SAFE_INTEGER;
          const db = b.due_date ? new Date(b.due_date).getTime() : Number.MAX_SAFE_INTEGER;
          return da - db;
        }),
  });
}

export function useMonth(month: string) {
  const uid = useUserId();
  return useQuery({
    queryKey: ["stats", uid, "month", month],
    queryFn: () => getMonth(uid, month, deviceTz()),
    enabled: !!uid,
  });
}

/** One project's board in the server's order (manual position), the whole year around today. */
export function useBoardTasks(projectId: string | undefined) {
  const uid = useUserId();
  return useQuery({
    queryKey: [...qk.projectOpen(uid, projectId ?? ""), "board"],
    queryFn: () => {
      const now = new Date();
      return getTasksByProject(projectId!, addDays(now, -365), addDays(now, 365), deviceTz());
    },
    enabled: !!uid && !!projectId,
  });
}

/** Stats that change when a task is checked off. */
export function invalidateStats(client: QueryClient, uid: string) {
  void client.invalidateQueries({ queryKey: ["stats", uid] });
  void client.invalidateQueries({ queryKey: ["projects", uid] });
  void client.invalidateQueries({ queryKey: ["tasks", uid, "project"] });
}

/** Check a task off (or back on) in place, with the row flipped right away. */
export function useToggleTask() {
  const client = useQueryClient();
  const uid = useUserId();
  return useMutation({
    mutationFn: ({ task, done }: { task: Task; done: boolean }) =>
      setTaskStatus(task.task_id, done ? "Complete" : ("Pending" as TaskStatus)),
    onMutate: async ({ task, done }) => {
      const key = ["tasks", uid];
      await client.cancelQueries({ queryKey: key });
      const before = client.getQueriesData<Task[]>({ queryKey: key });
      client.setQueriesData<Task[]>({ queryKey: key }, (rows) =>
        rows?.map((r) =>
          r.task_id === task.task_id ? { ...r, status: done ? "Complete" : "Pending" } : r,
        ),
      );
      return { before };
    },
    onError: (_e, _v, ctx) => {
      ctx?.before.forEach(([k, v]) => client.setQueryData(k, v));
    },
    onSettled: () => {
      void client.invalidateQueries({ queryKey: ["tasks", uid] });
      invalidateStats(client, uid);
    },
  });
}

export type TaskSection = { key: string; title: string; data: Task[] };

const byDue = (a: Task, b: Task) => {
  const da = a.due_date ? new Date(a.due_date).getTime() : Number.MAX_SAFE_INTEGER;
  const db = b.due_date ? new Date(b.due_date).getTime() : Number.MAX_SAFE_INTEGER;
  return da - db || a.title.localeCompare(b.title);
};

/** Late, Today, Upcoming, No date, Done. Empty sections are dropped. */
export function sectionTasks(rows: Task[], now = new Date()): TaskSection[] {
  const todayEnd = endOfDay(now).getTime();
  const late: Task[] = [];
  const today: Task[] = [];
  const upcoming: Task[] = [];
  const undated: Task[] = [];
  const done: Task[] = [];
  const todayStart = startOfDay(now).getTime();
  for (const t of rows) {
    const due = t.due_date ? new Date(t.due_date).getTime() : null;
    if (t.status === "Complete") {
      // Old completed tasks come back as "overdue"; keep only this window's.
      if (due === null || due >= todayStart) done.push(t);
      continue;
    }
    if (due === null) undated.push(t);
    else if (isLateDue(t.due_date, now)) late.push(t);
    else if (due <= todayEnd) today.push(t);
    else upcoming.push(t);
  }
  return [
    { key: "late", title: "Late", data: late.sort(byDue) },
    { key: "today", title: "Today", data: today.sort(byDue) },
    { key: "upcoming", title: "Upcoming", data: upcoming.sort(byDue) },
    { key: "undated", title: "No date", data: undated.sort(byDue) },
    { key: "done", title: "Done", data: done.sort(byDue) },
  ].filter((s) => s.data.length > 0);
}

/** Tasks tab: today through the next two weeks, plus late and undated ones. */
export function useTaskList() {
  const uid = useUserId();
  const today = startOfDay(new Date());
  return useQuery({
    queryKey: qk.list(uid, dayKey(today)),
    queryFn: () => getTasksByUser(uid, today, endOfDay(addDays(today, UPCOMING_DAYS))),
    enabled: !!uid,
  });
}

export function useMyProjects() {
  const uid = useUserId();
  return useQuery({ queryKey: qk.projects(uid), queryFn: () => getProjects(uid), enabled: !!uid });
}

/** Thrown when the task itself was saved but some of its subtasks were not. */
export class SubtasksNotSaved extends Error {}

async function addSubtasks(taskId: string, rows: DraftSubtask[]): Promise<Map<string, string>> {
  const ids = new Map<string, string>();
  if (rows.length === 0) return ids;
  let saved;
  try {
    saved = await createSubtasks(taskId, rows);
  } catch {
    throw new SubtasksNotSaved();
  }
  // The server skips rows it can't save, so match by title, in order.
  let from = 0;
  for (const s of saved) {
    const i = rows.findIndex((r, n) => n >= from && r.title === s.title);
    if (i < 0) continue;
    ids.set(rows[i].key, s.taskSubInstance_id);
    from = i + 1;
  }
  if (saved.length < rows.length) throw new SubtasksNotSaved();
  return ids;
}

/** Creates a task, then its subtasks (a repeating task can't hold any). */
export function useCreateTask() {
  const client = useQueryClient();
  const uid = useUserId();
  return useMutation({
    mutationFn: async ({ task, subtasks }: { task: NewTask; subtasks: DraftSubtask[] }) => {
      const created = await createTask(task);
      let subtasksSaved = true;
      if (created.task_id && subtasks.length > 0) {
        try {
          await addSubtasks(created.task_id, subtasks);
        } catch {
          subtasksSaved = false;
        }
      }
      return { ...created, subtasksSaved };
    },
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["tasks", uid] });
      invalidateStats(client, uid);
    },
  });
}

/**
 * Saves an edited task: changed fields, project, then subtasks. Everything
 * before the new subtasks can safely be sent twice, so a retry is fine.
 */
export function useSaveTask() {
  const client = useQueryClient();
  const uid = useUserId();
  return useMutation({
    mutationFn: async ({ taskId, base, next }: { taskId: string; base: TaskDraft; next: TaskDraft }) => {
      const changes: TaskChanges = {};
      if (next.title.trim() !== base.title) changes.title = next.title.trim();
      if (next.note.trim() !== base.note) changes.description = next.note.trim() || null;
      if (next.priority && next.priority !== base.priority) changes.priority = next.priority;
      const due = dueDate(next)?.toISOString() ?? null;
      if (due !== (dueDate(base)?.toISOString() ?? null)) changes.due_date = due;
      if (Object.keys(changes).length > 0) await updateTask(taskId, changes);
      if (next.projectId && next.projectId !== base.projectId) await moveTask(taskId, next.projectId);

      const kept = new Map(next.subtasks.filter((s) => s.id).map((s) => [s.id!, s]));
      for (const old of base.subtasks) {
        const now = kept.get(old.id!);
        if (!now) {
          await deleteSubtask(old.id!).catch((e) => {
            if (!(e instanceof ApiError && e.status === 404)) throw e;
          });
        } else if (now.done !== old.done) {
          await setSubtaskStatus(old.id!, now.done ? "Complete" : "Pending");
        }
      }
      const added = await addSubtasks(taskId, next.subtasks.filter((s) => !s.id));
      const order = next.subtasks.map((s) => s.id ?? added.get(s.key)).filter((x): x is string => !!x);
      await saveSubtaskOrder(taskId, order);
    },
    onSettled: () => {
      void client.invalidateQueries({ queryKey: ["tasks", uid] });
      invalidateStats(client, uid);
    },
  });
}

/** Undo for a task that was just added. */
export function useUndoAdd() {
  const client = useQueryClient();
  const uid = useUserId();
  return useMutation({
    mutationFn: ({ taskId, templateId }: { taskId?: string; templateId?: string }) =>
      templateId ? deleteRecurring(templateId) : taskId ? deleteTask(taskId) : Promise.resolve(),
    onSettled: () => {
      void client.invalidateQueries({ queryKey: ["tasks", uid] });
      invalidateStats(client, uid);
    },
  });
}

/** A task already loaded by any list, so opening the editor needs no request. */
export function findCachedTask(client: QueryClient, uid: string, taskId: string): (Task & { repeat?: RepeatInfo | null }) | undefined {
  for (const [, rows] of client.getQueriesData<Task[]>({ queryKey: ["tasks", uid] })) {
    const hit = Array.isArray(rows) ? rows.find((r) => r.task_id === taskId) : undefined;
    if (hit) return hit;
  }
  return undefined;
}

export function useCreateProject() {
  const client = useQueryClient();
  const uid = useUserId();
  return useMutation({
    mutationFn: (p: NewProject) => createProject(p),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["projects", uid] });
    },
  });
}

/** "Every repeat": deletes the template and its open copies. */
export function useDeleteRecurring() {
  const client = useQueryClient();
  const uid = useUserId();
  return useMutation({
    mutationFn: (templateId: string) => deleteRecurring(templateId),
    onSettled: () => {
      void client.invalidateQueries({ queryKey: ["tasks", uid] });
      void client.invalidateQueries({ queryKey: ["projects", uid] });
      invalidateStats(client, uid);
    },
  });
}

/** Removes the row at once; puts it back if the server says no. */
export function useDeleteTask() {
  const client = useQueryClient();
  const uid = useUserId();
  return useMutation({
    mutationFn: (task: Task) => deleteTask(task.task_id),
    onMutate: async (task) => {
      const key = ["tasks", uid];
      await client.cancelQueries({ queryKey: key });
      const before = client.getQueriesData<Task[]>({ queryKey: key });
      client.setQueriesData<Task[]>({ queryKey: key }, (rows) =>
        rows?.filter((r) => r.task_id !== task.task_id),
      );
      return { before };
    },
    onError: (_e, _v, ctx) => {
      ctx?.before.forEach(([k, v]) => client.setQueryData(k, v));
    },
    onSettled: () => {
      void client.invalidateQueries({ queryKey: ["tasks", uid] });
      invalidateStats(client, uid);
    },
  });
}
