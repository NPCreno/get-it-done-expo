import { AppState, Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Crypto from "expo-crypto";
import * as Notifications from "expo-notifications";
import { create } from "zustand";
import { saveFocusSession } from "@/lib/api/focus";

/**
 * Focus timer. It stores times, never a ticking counter: every screen works
 * out time left from `endsAt`, so closing or killing the app changes nothing.
 * A local notification is scheduled for the end when the timer starts; pause
 * cancels it and resume schedules a new one.
 */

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
      taskId?: string;
      taskTitle?: string;
    }
  | { phase: "done"; minutes: number; taskTitle?: string; at: number };

const KEY = "gid.focus.v1";
const END_ID = "gid.focus.end";
const ONGOING_ID = "gid.focus.ongoing";
export const FOCUS_CATEGORY = "gid.focus";
export const FOCUS_CHANNEL = "focus";

type Store = {
  state: FocusState;
  loaded: boolean;
  load: () => Promise<void>;
  start: (minutes: number, task?: { id: string; title: string }) => Promise<void>;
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

async function scheduleEnd(endsAt: number, plannedMin: number, taskTitle?: string) {
  const seconds = Math.max(1, Math.round((endsAt - Date.now()) / 1000));
  await Notifications.scheduleNotificationAsync({
    identifier: END_ID,
    content: {
      title: "Focus done. Take 5.",
      body: taskTitle ? `${plannedMin} min on ${taskTitle}` : `${plannedMin} min of focus`,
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
        title: taskTitle ? `Focus · ${taskTitle}` : "Focus",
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
  start: async (minutes, task) => {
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
      taskId: task?.id,
      taskTitle: task?.title,
    };
    set({ state });
    persist(state);
    await ensureFocusNotifications().catch(() => undefined);
    await cancelAll();
    await scheduleEnd(state.endsAt, minutes, task?.title).catch(() => undefined);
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
    await cancelAll();
  },
  resume: async () => {
    const s = get().state;
    if (s.phase !== "paused") return;
    const now = Date.now();
    const state: FocusState = { ...s, phase: "running", endsAt: now + s.leftMs, runStartedAt: now };
    set({ state });
    persist(state);
    await cancelAll();
    await scheduleEnd(state.endsAt, s.plannedMin, s.taskTitle).catch(() => undefined);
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
      await cancelAll();
      await scheduleEnd(state.endsAt, state.plannedMin, state.taskTitle).catch(() => undefined);
    }
  },
  stop: async () => {
    const s = get().state;
    await cancelAll();
    if (s.phase === "running" || s.phase === "paused") {
      const now = Date.now();
      const minutes = await record(s, now);
      const state: FocusState = minutes > 0 ? { phase: "done", minutes, taskTitle: s.taskTitle, at: now } : { phase: "idle" };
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
    const state: FocusState = { phase: "done", minutes, taskTitle: s.taskTitle, at: s.endsAt };
    set({ state });
    persist(state);
  },
  dismissDone: () => {
    set({ state: { phase: "idle" } });
    persist({ phase: "idle" });
  },
  reset: async () => {
    await cancelAll();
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
