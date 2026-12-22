import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";

/** How the timer sheet looks. Remembered on this device only. */
export type TimerStyle = "dial" | "fill" | "digits" | "tomato";
export const TIMER_STYLES: TimerStyle[] = ["dial", "fill", "digits", "tomato"];
export const TIMER_STYLE_LABEL: Record<TimerStyle, string> = {
  dial: "Dial",
  fill: "Fill",
  digits: "Big digits",
  tomato: "3D tomato",
};

const KEY = "gid.timerStyle.v1";

type Store = { style: TimerStyle; load: () => Promise<void>; choose: (style: TimerStyle) => void };

export const useTimerStyle = create<Store>((set) => ({
  style: "dial",
  load: async () => {
    const saved = await AsyncStorage.getItem(KEY).catch(() => null);
    const style = TIMER_STYLES.find((s) => s === saved);
    if (style) set({ style });
  },
  choose: (style) => {
    set({ style });
    void AsyncStorage.setItem(KEY, style).catch(() => undefined);
  },
}));
