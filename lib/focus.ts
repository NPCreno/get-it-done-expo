import { useEffect, useState } from "react";
import { AppState, Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Crypto from "expo-crypto";
import { create } from "zustand";
import { saveFocusSession } from "@/lib/api/focus";
import * as Notifications from "@/lib/notifications";

/**
 * Focus timer. It stores times, never a ticking counter: every screen works
 * out time left from `endsAt`, so closing or killing the app changes nothing.
 * A local notification is scheduled for the end when the timer starts; pause
 * cancels it and resume schedules a new one.
 */

/** Same three timers as the web (lib/timerService TimerConfig): 25 / 5 / 15 min. */
export type TimerKind = "focus" | "shortBreak" | "longBreak";
export const TIMER_MINUTES: Record<TimerKind, number> = { focus: 25, shortBreak: 5, longBreak: 15 };

export type FocusState =
  | { phase: "idle" }
  | {
      phase: "running" | "paused";
      clientId: string;
      /** First start, ISO with zone. */
      startedAt: string;
      /** Planned length in minutes (grows with +5). */
      plannedMin: number;
      /** Running: the end time in ms. */
      endsAt: number;
      /** Paused: time that was left. */
      leftMs: number;
      /** Focused time before the current run, in ms. */
      focusedMs: number;
      /** When the current run started, in ms. */
      runStartedAt: number;
      /** Missing on timers saved before breaks existed: treat as focus. */
      kind?: TimerKind;
      taskId?: string;
      taskTitle?: string;
    }
  | { phase: "done"; minutes: number; taskTitle?: string; at: number; kind?: TimerKind };

const KEY = "gid.focus.v1";
const END_ID = "gid.focus.end";
const ONGOING_ID = "gid.focus.ongoing";
export const FOCUS_CATEGORY = "gid.focus";
export const FOCUS_CHANNEL = "focus";

type Store = {
  state: FocusState;
  loaded: boolean;
  load: () => Promise<void>;
  start: (minutes: number, task?: { id: string; title: string }, kind?: TimerKind) => Promise<void>;
  /** Reset: drop the running timer without saving it (web parity). */
  discard: () => Promise<void>;
  /** Unlink the task from the running focus round. */
  unlink: () => void;
  pause: () => Promise<void>;
  resume: () => Promise<void>;
  addFive: () => Promise<void>;
  stop: () => Promise<void>;
  /** Finishes the run if its end time has passed. */
  check: () => Promise<void>;
  dismissDone: () => void;
  /** Sign-out: drop the timer and its notifications without saving. */
  reset: () => Promise<void>;
};

const persist = (s: FocusState) => void AsyncStorage.setItem(KEY, JSON.stringify(s));

const fmtTime = (ms: number) => {
  const d = new Date(ms);
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
};

async function cancelAll() {
  await Promise.allSettled([
    Notifications.cancelScheduledNotificationAsync(END_ID),
    Notifications.dismissNotificationAsync(ONGOING_ID),
  ]);
}

async function scheduleEnd(endsAt: number, plannedMin: number, taskTitle?: string, kind: TimerKind = "focus") {
  const seconds = Math.max(1, Math.round((endsAt - Date.now()) / 1000));
  const brk = kind !== "focus";
  await Notifications.scheduleNotificationAsync({
    identifier: END_ID,
    content: {
      title: brk ? "Break over. Back to focus." : "Focus done. Take 5.",
      body: brk
        ? `${plannedMin} min break`
        : taskTitle
          ? `${plannedMin} min on ${taskTitle}`
          : `${plannedMin} min of focus`,
      sound: true,
      ...(Platform.OS === "android" ? { channelId: FOCUS_CHANNEL } : {}),
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds,
      ...(Platform.OS === "android" ? { channelId: FOCUS_CHANNEL } : {}),
    },
  });
  // Android: an ongoing notification with Pause / Stop / +5 min while it runs.
  if (Platform.OS === "android") {
    await Notifications.scheduleNotificationAsync({
      identifier: ONGOING_ID,
      content: {
        title: brk ? (kind === "longBreak" ? "Long break" : "Short break") : taskTitle ? `Focus · ${taskTitle}` : "Focus",
        body: `Ends at ${fmtTime(endsAt)}`,
        sticky: true,
        autoDismiss: false,
        categoryIdentifier: FOCUS_CATEGORY,
        priority: Notifications.AndroidNotificationPriority.LOW,
      },
      trigger: { channelId: FOCUS_CHANNEL } as Notifications.NotificationTriggerInput,
    });
  }
}

/** Asks once; the timer still works without notifications. */
export async function ensureFocusNotifications() {
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(FOCUS_CHANNEL, {
      name: "Focus timer",
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  await Notifications.setNotificationCategoryAsync(FOCUS_CATEGORY, [
    { identifier: "pause", buttonTitle: "Pause", options: { opensAppToForeground: false } },
    { identifier: "stop", buttonTitle: "Stop", options: { opensAppToForeground: false } },
    { identifier: "plus5", buttonTitle: "+5 min", options: { opensAppToForeground: false } },
  ]);
  const cur = await Notifications.getPermissionsAsync();
  if (!cur.granted && cur.canAskAgain) await Notifications.requestPermissionsAsync();
}

function focusedMinutes(s: Extract<FocusState, { phase: "running" | "paused" }>, now: number) {
  const run = s.phase === "running" ? Math.min(now, s.endsAt) - s.runStartedAt : 0;
  return Math.round((s.focusedMs + Math.max(0, run)) / 60_000);
}

/** Saves a finished session. Sessions under a minute are not saved (the API minimum is 1). */
async function record(s: Extract<FocusState, { phase: "running" | "paused" }>, endedAt: number) {
  const minutes = Math.min(180, focusedMinutes(s, endedAt));
  // Breaks are never saved as focus sessions (same as the web).
  if ((s.kind ?? "focus") !== "focus") return minutes;
  if (minutes < 1) return 0;
  try {
    await saveFocusSession({
      clientId: s.clientId,
      startedAt: s.startedAt,
      endedAt: new Date(endedAt).toISOString(),
      minutes,
      taskId: s.taskId,
    });
  } catch {
    // Kept on the phone only if this fails; the timer itself never depends on the network.
  }
  return minutes;
}

export const useFocus = create<Store>((set, get) => ({
  state: { phase: "idle" },
  loaded: false,
  load: async () => {
    if (get().loaded) return;
    try {
      const raw = await AsyncStorage.getItem(KEY);
      const state = raw ? (JSON.parse(raw) as FocusState) : { phase: "idle" as const };
      set({ state, loaded: true });
      await get().check();
    } catch {
      set({ loaded: true });
    }
  },
  start: async (minutes, task, kind = "focus") => {
    const now = Date.now();
    const state: FocusState = {
      phase: "running",
      clientId: Crypto.randomUUID(),
      startedAt: new Date(now).toISOString(),
      plannedMin: minutes,
      endsAt: now + minutes * 60_000,
      leftMs: minutes * 60_000,
      focusedMs: 0,
      runStartedAt: now,
      kind,
      taskId: kind === "focus" ? task?.id : undefined,
      taskTitle: kind === "focus" ? task?.title : undefined,
    };
    set({ state });
    persist(state);
    // Notifications are extra: a failure here (Expo Go, no permission) never stops the timer.
    await ensureFocusNotifications().catch(() => undefined);
    await cancelAll().catch(() => undefined);
    await scheduleEnd(state.endsAt, minutes, state.taskTitle, kind).catch(() => undefined);
  },
  unlink: () => {
    const s = get().state;
    if (s.phase !== "running" && s.phase !== "paused") return;
    const state: FocusState = { ...s, taskId: undefined, taskTitle: undefined };
    set({ state });
    persist(state);
  },
  discard: async () => {
    set({ state: { phase: "idle" } });
    persist({ phase: "idle" });
    await cancelAll().catch(() => undefined);
  },
  pause: async () => {
    const s = get().state;
    if (s.phase !== "running") return;
    const now = Date.now();
    const state: FocusState = {
      ...s,
      phase: "paused",
      leftMs: Math.max(0, s.endsAt - now),
      focusedMs: s.focusedMs + (now - s.runStartedAt),
    };
    set({ state });
    persist(state);
    await cancelAll().catch(() => undefined);
  },
  resume: async () => {
    const s = get().state;
    if (s.phase !== "paused") return;
    const now = Date.now();
    const state: FocusState = { ...s, phase: "running", endsAt: now + s.leftMs, runStartedAt: now };
    set({ state });
    persist(state);
    await cancelAll().catch(() => undefined);
    await scheduleEnd(state.endsAt, s.plannedMin, s.taskTitle, s.kind).catch(() => undefined);
  },
  addFive: async () => {
    const s = get().state;
    if (s.phase === "idle" || s.phase === "done") return;
    const state: FocusState =
      s.phase === "running"
        ? { ...s, endsAt: s.endsAt + 5 * 60_000, plannedMin: s.plannedMin + 5 }
        : { ...s, leftMs: s.leftMs + 5 * 60_000, plannedMin: s.plannedMin + 5 };
    set({ state });
    persist(state);
    if (state.phase === "running") {
      await cancelAll().catch(() => undefined);
      await scheduleEnd(state.endsAt, state.plannedMin, state.taskTitle, state.kind).catch(() => undefined);
    }
  },
  stop: async () => {
    const s = get().state;
    await cancelAll().catch(() => undefined);
    if (s.phase === "running" || s.phase === "paused") {
      const now = Date.now();
      const minutes = await record(s, now);
      const state: FocusState =
        minutes > 0 ? { phase: "done", minutes, taskTitle: s.taskTitle, at: now, kind: s.kind } : { phase: "idle" };
      set({ state });
      persist(state);
      return;
    }
    set({ state: { phase: "idle" } });
    persist({ phase: "idle" });
  },
  check: async () => {
    const s = get().state;
    if (s.phase !== "running" || Date.now() < s.endsAt) return;
    await Notifications.dismissNotificationAsync(ONGOING_ID).catch(() => undefined);
    const minutes = await record(s, s.endsAt);
    const state: FocusState = { phase: "done", minutes, taskTitle: s.taskTitle, at: s.endsAt, kind: s.kind };
    set({ state });
    persist(state);
  },
  dismissDone: () => {
    set({ state: { phase: "idle" } });
    persist({ phase: "idle" });
  },
  reset: async () => {
    await cancelAll().catch(() => undefined);
    set({ state: { phase: "idle" }, loaded: false });
    await AsyncStorage.removeItem(KEY);
  },
}));

/**
 * Wires notification buttons and app focus to the timer. Call once at the root.
 * Returns a cleanup.
 */
export function startFocusWiring(): () => void {
  void useFocus.getState().load();
  const sub = Notifications.addNotificationResponseReceivedListener((r) => {
    const f = useFocus.getState();
    if (r.actionIdentifier === "pause") void f.pause();
    else if (r.actionIdentifier === "stop") void f.stop();
    else if (r.actionIdentifier === "plus5") void f.addFive();
  });
  const app = AppState.addEventListener("change", (st) => {
    if (st === "active") void useFocus.getState().check();
  });
  return () => {
    sub.remove();
    app.remove();
  };
}

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/**
 * Current time, refreshed every second while `on`. Use the returned value in
 * render: with the React Compiler on, a bare Date.now() in render is memoised
 * and the clock looks frozen (this is why the timer seemed not to run).
 */
export function useNow(on: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  // Catch up in the same render the timer starts or stops, so a stale time never shows.
  const [wasOn, setWasOn] = useState(on);
  if (wasOn !== on) {
    setWasOn(on);
    setNow(() => Date.now());
  }
  useEffect(() => {
    if (!on) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [on]);
  return now;
}

/** Time left in ms for a running or paused timer at `now`. */
export function timeLeft(s: FocusState, now: number): number {
  if (s.phase === "running") return Math.max(0, s.endsAt - now);
  if (s.phase === "paused") return s.leftMs;
  return 0;
}
