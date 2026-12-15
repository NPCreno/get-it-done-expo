import { apiData, qs } from "@/lib/api/client";

export type ProjectStatus = "active" | "finished" | "archived";

export type ProjectOverviewRow = {
  project_id: string;
  title: string | null;
  color: string | null;
  status: ProjectStatus;
  total: number;
  done: number;
  nextTask: { task_id: string; title: string; due_date: string | null } | null;
  owner_username?: string | null;
};

export type ProjectsOverview = {
  projects: ProjectOverviewRow[];
  shared: ProjectOverviewRow[];
  counts: { active: number; finished: number; archived: number; finishedThisMonth: number };
  week: { tasksDone: number; focusMinutes: number };
};

/** tz is required by the server; falls back to UTC if the device has none. */
export function getProjectsOverview(tz?: string) {
  return apiData<ProjectsOverview>("GET", `/projects/overview${qs({ tz: tz ?? "UTC" })}`);
}
