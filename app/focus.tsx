import { useEffect, useMemo, useState } from "react";
import { AccessibilityInfo, Alert, Platform, Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import Feather from "@expo/vector-icons/Feather";
import * as Haptics from "expo-haptics";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { AppText, Button } from "@/components/ui";
import { DialFace, DigitsFace, FillFace } from "@/components/timer/faces";
import { TomatoFace } from "@/components/timer/TomatoFace";
import { KIND_LABEL } from "@/components/timer/shared";
import { TIMER_MINUTES, timeLeft, useFocus, useNow, type TimerKind } from "@/lib/focus";
import { sectionTasks, useTaskList } from "@/lib/queries";
import { TIMER_STYLE_LABEL, TIMER_STYLES, useTimerStyle, type TimerStyle } from "@/lib/timerStyle";
import { useTheme } from "@/theme/ThemeProvider";

/*
 * The timer sheet, design C: four looks for the same timer. Swipe the timer (or
 * tap a dot) to preview another one live; "Use this style" keeps it.
 */

const KINDS: TimerKind[] = ["focus", "shortBreak", "longBreak"];
const SHORT: Record<TimerKind, string> = { focus: "Focus", shortBreak: "Short", longBreak: "Long" };
const FACE_HEIGHT = 324;

export default function FocusSheet() {
  const { colors } = useTheme();
  const reduce = useReducedMotion();
  const { width } = useWindowDimensions();
  const f = useFocus();
  const s = f.state;
  const active = s.phase === "running" || s.phase === "paused";
  const running = s.phase === "running";
  const paused = s.phase === "paused";
  const done = s.phase === "done";
  const [picked, setPicked] = useState<TimerKind>("focus");
  const kind: TimerKind = active ? (s.kind ?? "focus") : picked;
  /** Minutes set by winding the tomato; null = the mode's own length. */
  const [wound, setWound] = useState<number | null>(null);
  const [taskId, setTaskId] = useState<string | undefined>();
  const [tasksOpen, setTasksOpen] = useState(false);

  const saved = useTimerStyle((x) => x.style);
  const choose = useTimerStyle((x) => x.choose);
  const [preview, setPreview] = useState<TimerStyle | null>(null);
  const style = preview ?? saved;
  const index = TIMER_STYLES.indexOf(style);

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
  const total = active ? s.plannedMin : (wound ?? TIMER_MINUTES[kind]);
  const left = active ? timeLeft(s, now) / 1000 : done ? 0 : total * 60;

  // Time is up: a light tap and one small bounce. The sound is the notification's.
  const bounce = useSharedValue(1);
  useEffect(() => {
    if (!ended) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    // The tomato squashes by itself.
    if (!reduce && style !== "tomato") {
      bounce.set(
        withSequence(withTiming(0.94, { duration: 110 }), withTiming(1.05, { duration: 150 }), withTiming(1, { duration: 140 })),
      );
    }
    void f.check();
  }, [ended, f, reduce, bounce, style]);

  // Screen readers hear the time once a minute, not every second.
  const minutesLeft = Math.ceil(left / 60);
  useEffect(() => {
    if (running && minutesLeft > 0) {
      AccessibilityInfo.announceForAccessibility(`${minutesLeft} ${minutesLeft === 1 ? "minute" : "minutes"} left`);
    }
  }, [running, minutesLeft]);

  const x = useSharedValue(0);
  const show = (i: number) => {
    const next = TIMER_STYLES[i];
    if (!next || next === style) return;
    void Haptics.selectionAsync();
    setPreview(next === saved ? null : next);
    if (!reduce) {
      x.set(i > index ? width * 0.5 : -width * 0.5);
      x.set(withTiming(0, { duration: 200 }));
    }
  };
  const makeSwipe = () =>
    Gesture.Pan()
      .activeOffsetX([-16, 16])
      .failOffsetY([-14, 14])
      .onUpdate((e) => {
        const edge = (e.translationX > 0 && index === 0) || (e.translationX < 0 && index === TIMER_STYLES.length - 1);
        x.set(edge ? e.translationX * 0.2 : e.translationX);
      })
      .onEnd((e) => {
        const step = e.translationX < -56 || e.velocityX < -600 ? 1 : e.translationX > 56 || e.velocityX > 600 ? -1 : 0;
        if (step !== 0 && index + step >= 0 && index + step < TIMER_STYLES.length) runOnJS(show)(index + step);
        else x.set(withTiming(0, { duration: 160 }));
      })
      .onFinalize((_e, ok) => {
        if (!ok) x.set(withTiming(0, { duration: 160 }));
      });
  const faceStyle = useAnimatedStyle(() => ({
    opacity: 1 - Math.min(0.7, Math.abs(x.get()) / width),
    transform: [{ translateX: x.get() }, { scale: bounce.get() }],
  }));

  const chooseKind = (k: TimerKind) => {
    if (k === kind) return;
    if (!active) {
      if (done) f.dismissDone();
      setWound(null);
      setPicked(k);
      return;
    }
    Alert.alert(`Switch to ${KIND_LABEL[k]}?`, `Switching to ${KIND_LABEL[k]} mode will reset the timer.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Switch",
        onPress: () => {
          void f.discard();
          setWound(null);
          setPicked(k);
        },
      },
    ]);
  };

  const toggle = () => {
    void Haptics.selectionAsync();
    if (running) return void f.pause();
    if (paused) return void f.resume();
    if (done) f.dismissDone();
    const t = kind === "focus" ? tasks.find((v) => v.task_id === taskId) : undefined;
    void f.start(total, t ? { id: t.task_id, title: t.title } : undefined, kind);
  };

  const canReset = active || done || wound !== null;
  const reset = () => {
    // Keep the mode that was running selected.
    setPicked(kind);
    setWound(null);
    if (active) void f.discard();
    else if (done) f.dismissDone();
  };

  const linkedTitle = active ? s.taskTitle : tasks.find((t) => t.task_id === taskId)?.title;
  const face = { kind, left, total, paused, reduce };
  const action = running ? "Pause" : paused ? "Resume" : "Start";
  const faceLabel = `${KIND_LABEL[kind]} timer, ${minutesLeft} of ${total} minutes left${paused ? ", paused" : done ? ", time is up" : ""}`;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.sheet }}
      contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 16, paddingBottom: 28 }}
    >
      {Platform.OS === "android" ? (
        <View style={{ height: 20, alignItems: "center", justifyContent: "center" }}>
          <View style={{ width: 32, height: 4, borderRadius: 2, backgroundColor: colors.empty }} />
        </View>
      ) : (
        <View style={{ height: 16 }} />
      )}
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <AppText size={14} bold accessibilityRole="header" accessibilityLiveRegion="polite">
          {TIMER_STYLE_LABEL[style]}
        </AppText>
        <View accessibilityRole="radiogroup" accessibilityLabel="Timer style" style={{ flexDirection: "row", marginRight: -10 }}>
          {TIMER_STYLES.map((t, i) => (
            <Pressable
              key={t}
              accessibilityRole="radio"
              accessibilityLabel={TIMER_STYLE_LABEL[t]}
              accessibilityState={{ checked: t === style }}
              onPress={() => show(i)}
              style={{ width: t === style ? 38 : 28, height: 48, alignItems: "center", justifyContent: "center" }}
            >
              <View
                style={{
                  width: t === style ? 18 : 6,
                  height: 6,
                  borderRadius: 3,
                  backgroundColor: t === style ? colors.accentText : colors.empty,
                }}
              />
            </Pressable>
          ))}
        </View>
      </View>

      <View accessibilityRole="radiogroup" accessibilityLabel="Timer type" style={{ flexDirection: "row", justifyContent: "center", gap: 12 }}>
        {KINDS.map((k) => {
          const on = k === kind;
          const minutes = on ? total : TIMER_MINUTES[k];
          return (
            <Pressable
              key={k}
              accessibilityRole="radio"
              accessibilityLabel={`${KIND_LABEL[k]}, ${minutes} minutes`}
              accessibilityState={{ checked: on }}
              onPress={() => chooseKind(k)}
              style={{ height: 48, justifyContent: "center" }}
            >
              <View
                style={{
                  height: 36,
                  paddingHorizontal: 14,
                  borderRadius: 18,
                  borderWidth: 1,
                  justifyContent: "center",
                  borderColor: on ? colors.accent : colors.border,
                  backgroundColor: on ? colors.accent : "transparent",
                }}
              >
                <AppText size={13} bold style={{ color: on ? colors.onAccent : colors.text }}>
                  {SHORT[k]} {minutes}
                </AppText>
              </View>
            </Pressable>
          );
        })}
      </View>

      <GestureDetector gesture={makeSwipe()}>
        <View
          accessible
          accessibilityRole="timer"
          accessibilityLabel={faceLabel}
          accessibilityActions={
            active || style !== "tomato"
              ? undefined
              : [
                  { name: "increment", label: "One minute more" },
                  { name: "decrement", label: "One minute less" },
                ]
          }
          onAccessibilityAction={(e) => {
            const by = e.nativeEvent.actionName === "increment" ? 1 : -1;
            setWound(Math.min(60, Math.max(1, total + by)));
          }}
          style={{ flexGrow: 1, minHeight: FACE_HEIGHT, marginVertical: 12, alignItems: "center", justifyContent: "center" }}
        >
          <Animated.View style={faceStyle}>
            {style === "dial" ? <DialFace {...face} /> : null}
            {style === "fill" ? <FillFace {...face} /> : null}
            {style === "digits" ? <DigitsFace {...face} /> : null}
            {style === "tomato" ? (
              <TomatoFace
                {...face}
                running={running}
                done={done}
                onWind={
                  active
                    ? undefined
                    : (m) => {
                        if (done) f.dismissDone();
                        setWound(m === TIMER_MINUTES[kind] ? null : m);
                      }
                }
              />
            ) : null}
          </Animated.View>
        </View>
      </GestureDetector>

      {done ? (
        <AppText size={15} style={{ textAlign: "center", paddingBottom: 12 }} accessibilityLiveRegion="polite">
          {(s.kind ?? "focus") === "focus" ? `Focus done: ${s.minutes} min. Take 5.` : "Break over. Back to focus when you’re ready."}
        </AppText>
      ) : null}

      {preview ? (
        <View style={{ paddingBottom: 12 }}>
          <Button
            label="Use this style"
            kind="outline"
            full
            onPress={() => {
              void Haptics.selectionAsync();
              choose(preview);
              setPreview(null);
            }}
          />
        </View>
      ) : null}

      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 14 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Reset timer"
          accessibilityState={{ disabled: !canReset }}
          disabled={!canReset}
          onPress={reset}
          style={{
            width: 48,
            height: 48,
            borderRadius: 24,
            borderWidth: 1,
            borderColor: colors.border,
            alignItems: "center",
            justifyContent: "center",
            opacity: canReset ? 1 : 0.4,
          }}
        >
          <Feather name="rotate-ccw" size={18} color={colors.text} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={action}
          onPress={toggle}
          android_ripple={{ color: colors.onAccent + "33" }}
          style={{
            width: 72,
            height: 56,
            borderRadius: 20,
            overflow: "hidden",
            backgroundColor: colors.accent,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Feather name={running ? "pause" : "play"} size={22} color={colors.onAccent} />
        </Pressable>
      </View>

      {/* The task: pick one before a focus round, unlink it while one runs. */}
      {active && linkedTitle ? (
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, minHeight: 48 }}>
          <AppText size={13} tone="muted" numberOfLines={1} style={{ flexShrink: 1 }}>
            Task: {linkedTitle}
          </AppText>
          <Pressable accessibilityRole="button" onPress={f.unlink} style={{ minHeight: 48, paddingHorizontal: 8, justifyContent: "center" }}>
            <AppText size={13} tone="accent" bold>
              Unlink
            </AppText>
          </Pressable>
        </View>
      ) : !active && kind === "focus" ? (
        <View>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: tasksOpen }}
            onPress={() => setTasksOpen((v) => !v)}
            style={{ minHeight: 48, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 }}
          >
            <AppText size={13} tone="muted" numberOfLines={1} style={{ flexShrink: 1 }}>
              Task: {linkedTitle ?? "none"}
            </AppText>
            <Feather name={tasksOpen ? "chevron-up" : "chevron-down"} size={16} color={colors.textMuted} />
          </Pressable>
          {tasksOpen
            ? [{ task_id: undefined as string | undefined, title: "No task" }, ...tasks].map((t) => {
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
                    style={{
                      minHeight: 48,
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      borderTopWidth: 1,
                      borderTopColor: colors.border,
                    }}
                  >
                    <AppText bold={on} tone={on ? "accent" : "default"} numberOfLines={1} style={{ flexShrink: 1 }}>
                      {t.title}
                    </AppText>
                    {on ? <Feather name="check" size={18} color={colors.accentText} /> : null}
                  </Pressable>
                );
              })
            : null}
          {tasksOpen && list.isPending ? (
            <AppText size={13} tone="muted">
              Loading tasks…
            </AppText>
          ) : null}
        </View>
      ) : (
        <View style={{ height: 48 }} />
      )}
    </ScrollView>
  );
}
