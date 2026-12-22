import { create } from "zustand";

/*
 * What was just added: the new row glows once when it shows up in a list, and
 * the snackbar offers Undo for 5 s. Also hands a project made from the task
 * editor back to it.
 */
export type Added = { title: string; taskId?: string; templateId?: string };

const SNACK_MS = 5000;

type Store = {
  added: Added | null;
  /** Kept after Undo is gone, so a slow refetch still glows. */
  glow: Added | null;
  show: (a: Added) => void;
  hide: () => void;
  newProjectId: string | null;
  offerProject: (id: string | null) => void;
};

let timer: ReturnType<typeof setTimeout> | undefined;
let glowTimer: ReturnType<typeof setTimeout> | undefined;

export const useJustAdded = create<Store>((set) => ({
  added: null,
  glow: null,
  show: (a) => {
    clearTimeout(timer);
    clearTimeout(glowTimer);
    set({ added: a, glow: a });
    timer = setTimeout(() => set({ added: null }), SNACK_MS);
    glowTimer = setTimeout(() => set({ glow: null }), SNACK_MS * 2);
  },
  hide: () => {
    clearTimeout(timer);
    set({ added: null });
  },
  newProjectId: null,
  offerProject: (id) => set({ newProjectId: id }),
}));
