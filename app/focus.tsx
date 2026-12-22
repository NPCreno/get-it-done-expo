import { useEffect, useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import Feather from "@expo/vector-icons/Feather";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import Svg, { Circle, Path, Text as SvgText } from "react-native-svg";
import { AppText, IconButton } from "@/components/ui";
import { SheetRow } from "@/components/Sheet";
import { TIMER_MINUTES, timeLeft, useFocus, useNow, type TimerKind } from "@/lib/focus";
import { sectionTasks, useTaskList } from "@/lib/queries";
import { useTheme } from "@/theme/ThemeProvider";

/*
 * The timer sheet, matching the web's Pomodoro dialog (DialTimer, board 17A):
 * Focus / Short / Long pills and a close X, a 60-minute dial whose wedge is the
 * time left, the time with "of N min", one quiet line, the linked task, and a
 * reset button beside a 72 dp play / pause.
 */

const KINDS: TimerKind[] = ["focus", "shortBreak", "longBreak"];
const SHORT: Record<TimerKind, string> = { focus: "Focus", shortBreak: "Short", longBreak: "Long" };
const LONG: Record<TimerKind, string> = { focus: "Focus", shortBreak: "Short break", longBreak: "Long break" };
const LINE: Record<TimerKind, string> = {
  focus: "Focus on one thing.",
  shortBreak: "Step away from the screen.",
  longBreak: "Time for a longer break. Get some air.",
};
const PAUSED_LINE = "Paused. Pick it up when you’re ready.";

/* ---- Dial geometry, ported from the web (components/pomodoro/geometry.ts) ---- */
const DIAL = { cx: 100, cy: 100, r: 80, faceR: 97, hubR: 46 };
const f2 = (n: number) => Number(n.toFixed(2)).toString();

function wedgePath(secondsLeft: number): string {
  const { cx, cy, r } = DIAL;
  const f = Math.min(1, Math.max(0, secondsLeft / 3600));
  if (!(f > 0)) return "";
  if (f >= 1) {
    return `M${f2(cx)} ${f2(cy - r)}A${r} ${r} 0 1 1 ${f2(cx)} ${f2(cy + r)}A${r} ${r} 0 1 1 ${f2(cx)} ${f2(cy - r)}Z`;
  }
  const a = f * 2 * Math.PI;
  const x = cx + r * Math.sin(a);
  const y = cy - r * Math.cos(a);
  return `M${f2(cx)} ${f2(cy)}L${f2(cx)} ${f2(cy - r)}A${r} ${r} 0 ${a > Math.PI ? 1 : 0} 1 ${f2(x)} ${f2(y)}Z`;
}

const TICKS = (() => {
  let d = "";
  for (let i = 0; i < 60; i++) {
    const a = (i * Math.PI) / 30;
    const r1 = i % 5 === 0 ? 84 : 89;
    d +=
      `M${(100 + r1 * Math.sin(a)).toFixed(1)} ${(100 - r1 * Math.cos(a)).toFixed(1)}` +
      `L${(100 + 94 * Math.sin(a)).toFixed(1)} ${(100 - 94 * Math.cos(a)).toFixed(1)}`;
  }
  return d;
})();

const NUMBERS = Array.from({ length: 12 }, (_, i) => {
  const a = (i * Math.PI) / 6;
  return { label: String(i * 5), x: 100 + 110 * Math.sin(a), y: 104 - 110 * Math.cos(a) };
});

const clock = (seconds: number) => {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

export default function FocusSheet() {
  const { colors, shape } = useTheme();
  const f = useFocus();
  const s = f.state;
  const active = s.phase === "running" || s.phase === "paused";
  const running = s.phase === "running";
  const [picked, setPicked] = useState<TimerKind>(() =>
    s.phase === "running" || s.phase === "paused" ? (s.kind ?? "focus") : "focus",
  );
  const kind: TimerKind = active ? (s.kind ?? "focus") : picked;
  const [taskId, setTaskId] = useState<string | undefined>();
  const [tasksOpen, setTasksOpen] = useState(false);
  const list = useTaskList();
  const tasks = useMemo(
    () =>
      sectionTasks(list.data ?? [])
        .filter((x) => x.key === "late" || x.key === "today")
        .flatMap((x) => x.data)
        .slice(0, 8),
    [list.data],
  );

  // `now` must be read in render: the React Compiler memoises a bare Date.now().
  const now = useNow(running);
  const ended = running && now >= s.endsAt;
  useEffect(() => {
    if (ended) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      void f.check();
    }
  }, [ended, f]);

  const fullMin = active ? s.plannedMin : TIMER_MINUTES[kind];
  const leftSec = active ? timeLeft(s, now) / 1000 : s.phase === "done" ? 0 : fullMin * 60;
  const isBreak = kind !== "focus";
  const wedge = kind === "focus" ? colors.accent : kind === "shortBreak" ? colors.brkWedge : colors.brk;
  const actionBg = isBreak ? colors.brk : colors.accent;
  const actionFg = isBreak ? colors.onBrk : colors.onAccent;
  const action = running ? "Pause" : s.phase === "paused" ? "Resume" : "Start";
  const line =
    s.phase === "paused"
      ? PAUSED_LINE
      : s.phase === "done"
        ? (s.kind ?? "focus") === "focus"
          ? `Focus done: ${s.minutes} min. Take 5.`
          : "Break over. Back to focus when you’re ready."
        : LINE[kind];
  const linkedTitle = active ? s.taskTitle : tasks.find((t) => t.task_id === taskId)?.title;

  const chooseKind = (k: TimerKind) => {
    if (k === kind) return;
    if (!active) {
      if (s.phase === "done") f.dismissDone();
      setPicked(k);
      return;
    }
    Alert.alert(`Switch to ${LONG[k]}?`, `Switching to ${LONG[k]} mode will reset the timer.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Switch",
        onPress: () => {
          void f.discard();
          setPicked(k);
        },
      },
    ]);
  };

  const toggle = () => {
    void Haptics.selectionAsync();
    if (running) return void f.pause();
    if (s.phase === "paused") return void f.resume();
    if (s.phase === "done") f.dismissDone();
    const t = kind === "focus" ? tasks.find((x) => x.task_id === taskId) : undefined;
    void f.start(TIMER_MINUTES[kind], t ? { id: t.task_id, title: t.title } : undefined, kind);
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.sheet }}
      contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 28, gap: 18, alignItems: "center" }}
    >
      {/* Mode pills + close */}
      <View style={{ alignSelf: "stretch", flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <View accessibilityRole="radiogroup" accessibilityLabel="Timer type" style={{ flexDirection: "row", gap: 4 }}>
          {KINDS.map((k) => {
            const on = k === kind;
            const dot = k === "focus" ? colors.accent : k === "shortBreak" ? colors.brkWedge : colors.brk;
            return (
              <Pressable
                key={k}
                accessibilityRole="radio"
                accessibilityLabel={LONG[k]}
                accessibilityState={{ checked: on }}
                onPress={() => chooseKind(k)}
                style={{
                  minHeight: 40,
                  paddingHorizontal: 12,
                  borderRadius: 20,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 8,
                  marginVertical: 4,
                  backgroundColor: on ? (k === "focus" ? colors.soft : colors.brkSub) : "transparent",
                }}
              >
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: on ? dot : colors.textMuted, opacity: on ? 1 : 0.5 }} />
                <AppText size={14} bold tone={on ? "default" : "muted"}>
                  {SHORT[k]}
                </AppText>
              </Pressable>
            );
          })}
        </View>
        <IconButton name="x" label="Close" onPress={() => router.back()} color={colors.textMuted} />
      </View>

      {/* Dial */}
      <View style={{ width: 300, height: 300, marginTop: 8 }}>
        <Svg width={300} height={300} viewBox="-24 -24 248 248" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Circle cx={DIAL.cx} cy={DIAL.cy} r={DIAL.faceR} fill={colors.raised} stroke={colors.border} strokeWidth={1} />
          <Path d={TICKS} stroke={colors.tick} strokeWidth={1.4} strokeLinecap="round" />
          {leftSec > 0 ? <Path d={wedgePath(leftSec)} fill={wedge} /> : null}
          <Circle cx={DIAL.cx} cy={DIAL.cy} r={DIAL.hubR} fill={colors.raised} />
          {NUMBERS.map((n) => (
            <SvgText key={n.label} x={n.x} y={n.y} textAnchor="middle" fontSize={9} fontWeight="bold" fill={colors.textMuted}>
              {n.label}
            </SvgText>
          ))}
        </Svg>
        <View
          pointerEvents="none"
          style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center" }}
        >
          <Text
            accessibilityRole="timer"
            accessibilityLabel={`${clock(leftSec)} left`}
            style={{
              fontSize: 44,
              lineHeight: 48,
              letterSpacing: -0.9,
              color: colors.text,
              fontFamily: shape.bodyBoldFont,
              fontVariant: ["tabular-nums"],
            }}
          >
            {clock(leftSec)}
          </Text>
          <AppText size={13} tone="muted">
            of {fullMin} min
          </AppText>
        </View>
      </View>

      <AppText size={15} tone="muted" style={{ textAlign: "center", lineHeight: 22 }}>
        {line}
      </AppText>

      {/* Linked task: "On: title · Unlink" while active; a picker before a focus round starts. */}
      {active && linkedTitle ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, maxWidth: "100%" }}>
          <AppText size={14} tone="muted" numberOfLines={1} style={{ flexShrink: 1 }}>
            On: {linkedTitle}
          </AppText>
          <Pressable accessibilityRole="button" onPress={f.unlink} style={{ minHeight: 44, justifyContent: "center" }}>
            <AppText size={14} tone="muted" bold>
              Unlink
            </AppText>
          </Pressable>
        </View>
      ) : !active && kind === "focus" ? (
        <View style={{ alignSelf: "stretch" }}>
          <SheetRow
            icon={<Feather name="check-circle" size={20} color={colors.textMuted} />}
            label="Focus on"
            value={linkedTitle ?? "No task"}
            onPress={() => setTasksOpen((v) => !v)}
            expanded={tasksOpen}
          />
          {tasksOpen ? (
            <View>
              {[{ task_id: undefined as string | undefined, title: "No task" }, ...tasks].map((t) => {
                const on = t.task_id === taskId;
                return (
                  <Pressable
                    key={t.task_id ?? "none"}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on }}
                    onPress={() => {
                      setTaskId(t.task_id);
                      setTasksOpen(false);
                    }}
                    android_ripple={{ color: colors.tone }}
                    style={{ minHeight: 48, paddingLeft: 32, paddingRight: 4, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}
                  >
                    <AppText bold={on} tone={on ? "accent" : "default"} numberOfLines={1} style={{ flexShrink: 1 }}>
                      {t.title}
                    </AppText>
                    {on ? <Feather name="check" size={18} color={colors.accentText} /> : null}
                  </Pressable>
                );
              })}
              {list.isPending ? (
                <AppText size={13} tone="muted" style={{ paddingLeft: 32 }}>
                  Loading tasks…
                </AppText>
              ) : null}
            </View>
          ) : null}
        </View>
      ) : null}

      {/* Reset · play/pause · spacer */}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 20 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Reset timer"
          disabled={!active}
          onPress={() => void f.discard()}
          style={{
            width: 48,
            height: 48,
            borderRadius: 24,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: colors.raised,
            alignItems: "center",
            justifyContent: "center",
            opacity: active ? 1 : 0,
          }}
        >
          <Feather name="rotate-ccw" size={20} color={colors.text} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={action}
          onPress={toggle}
          android_ripple={{ color: actionFg + "33", borderless: true, radius: 36 }}
          style={{
            width: 72,
            height: 72,
            borderRadius: 36,
            backgroundColor: actionBg,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Feather name={running ? "pause" : "play"} size={26} color={actionFg} style={running ? undefined : { marginLeft: 3 }} />
        </Pressable>
        <View style={{ width: 48, height: 48 }} />
      </View>
      <AppText size={13} tone="muted" bold style={{ marginTop: -8 }} accessibilityElementsHidden importantForAccessibility="no">
        {action}
      </AppText>
      <AppText size={12} tone="muted" style={{ textAlign: "center" }}>
        The timer keeps going if you close the app. You get a notification when it ends.
      </AppText>
    </ScrollView>
  );
}
