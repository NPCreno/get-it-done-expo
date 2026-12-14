import { apiData } from "@/lib/api/client";

export type FocusSessionBody = {
  clientId: string;
  startedAt: string;
  endedAt: string;
  minutes: number;
  taskId?: string;
};

/** Idempotent on clientId: a repeat returns the stored row. */
export function saveFocusSession(body: FocusSessionBody) {
  return apiData<unknown>("POST", "/focus-sessions", body);
}
