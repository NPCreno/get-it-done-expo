import { useEffect, useState } from "react";
import type { TimerKind } from "@/lib/focus";

export const KIND_LABEL: Record<TimerKind, string> = {
  focus: "Focus",
  shortBreak: "Short break",
  longBreak: "Long break",
};

export type FaceProps = {
  kind: TimerKind;
  /** Seconds left. */
  left: number;
  /** Full length in minutes. */
  total: number;
  paused: boolean;
  /** Reduce Motion is on. */
  reduce: boolean;
};

/** 18:40, 03:12 */
export const clock = (seconds: number) => {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

/**
 * `target`, but a jump (new mode, new length, reset) is counted to over `ms`.
 * The normal one-second steps pass straight through. `ms` 0 = never animate.
 */
export function useCountTo(target: number, ms: number): number {
  const [prev, setPrev] = useState(target);
  const [run, setRun] = useState<{ from: number; to: number } | null>(null);
  const [p, setP] = useState(0);
  if (prev !== target) {
    setPrev(target);
    if (ms > 0 && Math.abs(target - prev) > 2) {
      setRun({ from: run ? run.from + (run.to - run.from) * p : prev, to: target });
      setP(0);
    } else if (run) setRun({ from: run.from, to: target });
  }
  const running = run !== null;
  useEffect(() => {
    if (!running) return;
    let id = 0;
    let start = 0;
    const step = (t: number) => {
      start ||= t;
      const k = Math.min(1, (t - start) / ms);
      setP(1 - (1 - k) ** 3);
      if (k < 1) id = requestAnimationFrame(step);
      else setRun(null);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [running, ms]);
  return run ? run.from + (run.to - run.from) * p : target;
}
