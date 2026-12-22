import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, TextInput, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import Svg, { Circle } from "react-native-svg";
import { AppText, Button, Heading, Segmented } from "@/components/ui";
import { DoneCheck } from "@/components/DoneCheck";
import { JustAddedGlow, useIsJustAdded } from "@/components/JustAddedGlow";
import { openTask } from "@/components/TaskRow";
import { useWidgetEditing, WidgetBody, WidgetCard } from "@/components/today/WidgetCard";
import { addDays, dayKey, isLateDue, startOfWeek, timeLabel } from "@/lib/dates";
import type { Task } from "@/lib/api/tasks";
import {
  useDistribution,
  useMonth,
  useProjectOpenTasks,
  useProjectsOverview,
  useStreak,
  useToggleTask,
  useTodayWins,
  useTrend,
} from "@/lib/queries";
import { TIMER_MINUTES, timeLeft, useFocus, useNow } from "@/lib/focus";
import { useTheme } from "@/theme/ThemeProvider";

/* ------------------------------------------------------------------ Streak */

export function StreakWidget() {
  const q = useStreak();
  const s = q.data;
  return (
    <WidgetCard title="Streak">
      <WidgetBody loading={q.isPending} error={q.error} onRetry={() => void q.refetch()}>
        <Heading size={28}>
          {s?.count ?? 0} {s?.count === 1 ? "day" : "days"}
        </Heading>
        <AppText size={12} tone="muted">
          {s?.isLongest && (s?.count ?? 0) > 0
            ? "Your best yet"
            : `Best: ${s?.longest ?? s?.count ?? 0} days`}
        </AppText>
      </WidgetBody>
    </WidgetCard>
  );
}

/* -------------------------------------------------------------- Done ring */

function Ring({ done, total, size = 56 }: { done: number; total: number; size?: number }) {
  const { colors } = useTheme();
  const stroke = 7;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const part = total > 0 ? Math.min(1, done / total) : 0;
  return (
    <Svg width={size} height={size} accessibilityElementsHidden importantForAccessibility="no">
      <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.empty} strokeWidth={stroke} fill="none" />
      <Circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        stroke={colors.accent}
        strokeWidth={stroke}
        fill="none"
        strokeLinecap="round"
        strokeDasharray={`${c * part} ${c}`}
        rotation={-90}
        originX={size / 2}
        originY={size / 2}
      />
    </Svg>
  );
}

export function DoneWidget({
  tasks,
  loading,
  error,
  onRetry,
  isToday,
  dayLabel,
}: {
  tasks: Task[] | undefined;
  loading: boolean;
  error: unknown;
  onRetry: () => void;
  isToday: boolean;
  dayLabel: string;
}) {
  const total = tasks?.length ?? 0;
  const done = tasks?.filter((t) => t.status === "Complete").length ?? 0;
  const left = total - done;
  return (
    <WidgetCard title={isToday ? "Done today" : `Done ${dayLabel}`}>
      <WidgetBody loading={loading} error={error} onRetry={onRetry}>
        <View
          style={{ flexDirection: "row", alignItems: "center", gap: 16 }}
          accessible
          accessibilityLabel={`${done} of ${total} done`}
        >
          <Ring done={done} total={total} />
          <View style={{ gap: 2, flexShrink: 1 }}>
            <AppText size={18} bold>
              {done} of {total}
            </AppText>
            <AppText size={13} tone="muted">
              {total === 0 ? "Nothing planned" : left === 0 ? "All done" : `${left} to go`}
            </AppText>
          </View>
        </View>
      </WidgetBody>
    </WidgetCard>
  );
}

/* --------------------------------------------------------- Today's tasks */

function TaskGlow({ task }: { task: Task }) {
  return <JustAddedGlow on={useIsJustAdded(task.task_id, task.template_id)} />;
}

export function TasksWidget({
  tasks,
  loading,
  error,
  onRetry,
  isToday,
  dayLabel,
}: {
  tasks: Task[] | undefined;
  loading: boolean;
  error: unknown;
  onRetry: () => void;
  isToday: boolean;
  dayLabel: string;
}) {
  const { colors } = useTheme();
  const toggle = useToggleTask();
  const editing = useWidgetEditing();
  const shown = tasks?.slice(0, 4) ?? [];
  return (
    <WidgetCard
      title={isToday ? "Today’s tasks" : `Tasks ${dayLabel}`}
      link={tasks && tasks.length > 0 ? `All ${tasks.length}` : undefined}
      onLink={() => router.navigate("/tasks")}
    >
      <WidgetBody loading={loading} error={error} onRetry={onRetry}>
        {shown.length === 0 ? (
          <AppText size={14} tone="muted">
            {isToday ? "Nothing due today." : "Nothing due this day."}
          </AppText>
        ) : (
          shown.map((t, i) => {
            const done = t.status === "Complete";
            const late = !done && isLateDue(t.due_date);
            const when = timeLabel(t.due_date) || (t.due_date ? "Today" : "Any time");
            return (
              <View
                key={t.task_id}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  marginLeft: -10,
                  paddingVertical: 2,
                  borderTopWidth: i === 0 ? 0 : 1,
                  borderTopColor: colors.border,
                }}
              >
                <DoneCheck done={done} title={t.title} onToggle={() => toggle.mutate({ task: t, done: !done })} />
                <Pressable
                  accessibilityRole="button"
                  accessibilityHint="Opens the task"
                  disabled={editing}
                  onPress={() => openTask(t.task_id)}
                  style={{ flex: 1, minHeight: 44, justifyContent: "center" }}
                >
                  <AppText
                    numberOfLines={1}
                    style={done ? { textDecorationLine: "line-through", color: colors.textMuted } : undefined}
                  >
                    {t.title}
                  </AppText>
                  {t.project_title ? (
                    <AppText size={12} tone="muted" numberOfLines={1}>
                      {t.project_title}
                    </AppText>
                  ) : null}
                </Pressable>
                <TaskGlow task={t} />
                <AppText size={12} tone={late ? "danger" : "muted"}>
                  {late && !timeLabel(t.due_date) ? "Late" : when}
                </AppText>
              </View>
            );
          })
        )}
      </WidgetBody>
    </WidgetCard>
  );
}

/* ------------------------------------------------------ Completion trend */

type Range = "week" | "month";

export function TrendWidget() {
  const { colors } = useTheme();
  const [range, setRange] = useState<Range>("week");
  const now = new Date();
  const weekStart = startOfWeek(now);
  const weekKey = dayKey(weekStart);
  // Week mode asks for two weeks so it can compare with last week.
  const start =
    range === "week" ? addDays(weekStart, -7) : new Date(now.getFullYear(), now.getMonth(), 1);
  const end =
    range === "week" ? addDays(weekStart, 6) : new Date(now.getFullYear(), now.getMonth() + 1, 0);
  const q = useTrend(dayKey(start), dayKey(end));

  const { bars, total, prev } = useMemo(() => {
    const rows = q.data ?? [];
    const byDay = new Map(rows.map((p) => [p.date.slice(0, 10), p.completed]));
    if (range === "week") {
      const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
      const last = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i - 7));
      return {
        bars: days.map((d) => ({ key: dayKey(d), label: "MTWTFSS"[(d.getDay() + 6) % 7], v: byDay.get(dayKey(d)) ?? 0 })),
        total: days.reduce((n, d) => n + (byDay.get(dayKey(d)) ?? 0), 0),
        prev: last.reduce((n, d) => n + (byDay.get(dayKey(d)) ?? 0), 0),
      };
    }
    const count = end.getDate();
    const days = Array.from({ length: count }, (_, i) => new Date(now.getFullYear(), now.getMonth(), i + 1));
    return {
      bars: days.map((d) => ({ key: dayKey(d), label: d.getDate() % 7 === 1 ? String(d.getDate()) : "", v: byDay.get(dayKey(d)) ?? 0 })),
      total: days.reduce((n, d) => n + (byDay.get(dayKey(d)) ?? 0), 0),
      prev: null as number | null,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q.data, range, weekKey]);

  const max = Math.max(1, ...bars.map((b) => b.v));
  const todayKey = dayKey(now);
  const diff = prev === null ? null : total - prev;

  return (
    <WidgetCard title="Completion trend">
      <Segmented
        label="Range"
        value={range}
        onChange={setRange}
        options={[
          { value: "week", label: "Week" },
          { value: "month", label: "Month" },
        ]}
      />
      <WidgetBody loading={q.isPending} error={q.error} onRetry={() => void q.refetch()}>
        <View
          style={{ flexDirection: "row", alignItems: "flex-end", height: 70, gap: range === "week" ? 6 : 2 }}
          accessible
          accessibilityLabel={`${total} tasks done this ${range}`}
        >
          {bars.map((b) => (
            <View key={b.key} style={{ flex: 1, alignItems: "center", gap: 4 }}>
              <View
                style={{
                  width: "100%",
                  height: Math.max(5, (b.v / max) * 48),
                  borderRadius: 3,
                  backgroundColor: b.v > 0 ? colors.accent : colors.empty,
                }}
              />
              <AppText size={11} tone={b.key === todayKey ? "default" : "muted"} bold={b.key === todayKey} style={{ height: 14 }}>
                {b.label}
              </AppText>
            </View>
          ))}
        </View>
        <AppText size={13} tone="muted">
          {total} done this {range}
          {diff === null || diff === 0
            ? diff === 0
              ? " · same as last week"
              : ""
            : ` · ${Math.abs(diff)} ${diff > 0 ? "more" : "fewer"} than last week`}
        </AppText>
      </WidgetBody>
    </WidgetCard>
  );
}

/* ------------------------------------------------------------------ Focus */

const mmss = (ms: number) => {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
};

/** 48 dp tall pill: primary amber or tonal. */
function SmallButton({ label, onPress, primary }: { label: string; onPress: () => void; primary?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      android_ripple={{ color: colors.tone }}
      style={{
        minHeight: 48,
        minWidth: 48,
        paddingHorizontal: 16,
        borderRadius: 24,
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: primary ? colors.accent : colors.soft,
      }}
    >
      <AppText size={14} bold style={{ color: primary ? colors.onAccent : colors.text }}>
        {label}
      </AppText>
    </Pressable>
  );
}

const KIND_LABEL = { focus: "Focus", shortBreak: "Short break", longBreak: "Long break" } as const;

export function FocusWidget() {
  const f = useFocus();
  const s = f.state;
  // `now` must be read in render (React Compiler), see useNow.
  const now = useNow(s.phase === "running");
  const ended = s.phase === "running" && now >= s.endsAt;
  useEffect(() => {
    if (ended) void f.check();
  }, [ended, f]);

  if (s.phase === "running" || s.phase === "paused") {
    const left = timeLeft(s, now);
    const label = KIND_LABEL[s.kind ?? "focus"];
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={`${label} timer, ${mmss(left)} left. Open timer`} onPress={() => router.push("/focus")}>
        <WidgetCard title={s.phase === "running" ? label : `${label} · paused`}>
          <Heading size={32} style={{ fontVariant: ["tabular-nums"] }}>
            {mmss(left)}
          </Heading>
          {s.taskTitle ? (
            <AppText size={12} tone="muted" numberOfLines={1}>
              On: {s.taskTitle}
            </AppText>
          ) : null}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {s.phase === "running" ? (
              <SmallButton label="Pause" onPress={() => void f.pause()} />
            ) : (
              <SmallButton label="Resume" primary onPress={() => void f.resume()} />
            )}
            <SmallButton label="Stop" onPress={() => void f.stop()} />
          </View>
        </WidgetCard>
      </Pressable>
    );
  }
  if (s.phase === "done") {
    const brk = (s.kind ?? "focus") !== "focus";
    return (
      <WidgetCard title={brk ? "Break over" : "Focus done"}>
        <Heading size={22}>{brk ? "Back to it." : "Take 5."}</Heading>
        <AppText size={12} tone="muted" numberOfLines={2}>
          {s.minutes} min{s.taskTitle ? ` on ${s.taskTitle}` : ""}
        </AppText>
        <View style={{ flexDirection: "row", gap: 6 }}>
          <SmallButton label="OK" onPress={f.dismissDone} />
          <SmallButton label={brk ? "Focus" : "Break"} primary onPress={() => {
            f.dismissDone();
            router.push("/focus");
          }} />
        </View>
      </WidgetCard>
    );
  }
  return (
    <WidgetCard title="Focus">
      <Heading size={32}>25:00</Heading>
      <Button
        label="Start 25 min"
        full
        onPress={() => {
          void f.start(TIMER_MINUTES.focus);
          router.push("/focus");
        }}
      />
    </WidgetCard>
  );
}

/* ------------------------------------------------------------ By project */

const isHex = (c: string) => /^#[0-9a-f]{3,8}$/i.test(c);

export function ByProjectWidget() {
  const { colors } = useTheme();
  const now = new Date();
  const q = useDistribution(now.getMonth() + 1, now.getFullYear());
  const rows = useMemo(() => {
    const data = (q.data ?? []).filter((d) => d.value > 0).sort((a, b) => b.value - a.value);
    const sum = data.reduce((n, d) => n + d.value, 0);
    if (sum === 0) return [];
    const top = data.slice(0, 2);
    const rest = data.slice(2).reduce((n, d) => n + d.value, 0);
    const out = top.map((d) => ({ title: d.title, pct: Math.round((d.value / sum) * 100), color: isHex(d.fill) ? d.fill : colors.accent }));
    if (rest > 0) out.push({ title: "Other", pct: Math.round((rest / sum) * 100), color: colors.borderStrong });
    return out;
  }, [q.data, colors]);
  return (
    <WidgetCard title="By project">
      <WidgetBody loading={q.isPending} error={q.error} onRetry={() => void q.refetch()}>
        {rows.length === 0 ? (
          <AppText size={13} tone="muted">
            No project tasks done this month yet.
          </AppText>
        ) : (
          rows.map((r) => (
            <View key={r.title} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: r.color }} />
              <AppText size={13} numberOfLines={1} style={{ flex: 1 }}>
                {r.title}
              </AppText>
              <AppText size={13} bold>
                {r.pct}%
              </AppText>
            </View>
          ))
        )}
      </WidgetBody>
    </WidgetCard>
  );
}

/* ------------------------------------------------------------------ Wins */

export function WinsWidget() {
  const { colors } = useTheme();
  const q = useTodayWins();
  const wins = q.data?.doneToday ?? [];
  return (
    <WidgetCard title="Wins today">
      <WidgetBody loading={q.isPending} error={q.error} onRetry={() => void q.refetch()}>
        {wins.length === 0 ? (
          <AppText size={14} tone="muted">
            Finish a task and it shows up here.
          </AppText>
        ) : (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {wins.slice(0, 6).map((w) => (
              <View
                key={w.task_id}
                style={{ backgroundColor: colors.accentSubtle, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, maxWidth: "100%" }}
              >
                <AppText size={13} tone="accent" bold numberOfLines={1}>
                  {w.title}
                </AppText>
              </View>
            ))}
          </View>
        )}
      </WidgetBody>
    </WidgetCard>
  );
}

/* ------------------------------------------------------------------ Board */

export function BoardWidget() {
  const { colors } = useTheme();
  const ov = useProjectsOverview();
  const editing = useWidgetEditing();
  const project = useMemo(() => {
    const rows = [...(ov.data?.projects ?? []), ...(ov.data?.shared ?? [])].filter((p) => p.status === "active");
    return rows.sort((a, b) => b.total - b.done - (a.total - a.done))[0];
  }, [ov.data]);
  const tasks = useProjectOpenTasks(project?.project_id);
  const label = (t: { due_date: string | null }) => {
    if (!t.due_date) return "";
    const d = new Date(t.due_date);
    const days = Math.round((d.setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86_400_000);
    if (days < 0) return "Late";
    if (days === 0) return "Due today";
    if (days === 1) return "Due tomorrow";
    return `Due ${new Date(t.due_date).toLocaleDateString(undefined, { weekday: "short" })}`;
  };
  return (
    <WidgetCard
      title={project ? `${project.title || "Untitled"} · In progress` : "Board"}
      link={project ? "Open" : undefined}
      onLink={() => router.navigate("/projects")}
    >
      <WidgetBody loading={ov.isPending} error={ov.error} onRetry={() => void ov.refetch()}>
        {!project ? (
          <AppText size={14} tone="muted">
            No active projects yet.
          </AppText>
        ) : tasks.isPending ? (
          <AppText size={13} tone="muted">
            Loading…
          </AppText>
        ) : (tasks.data ?? []).length === 0 ? (
          <AppText size={14} tone="muted">
            No open tasks on this board.
          </AppText>
        ) : (
          (tasks.data ?? []).slice(0, 3).map((t, i) => (
            <Pressable
              key={t.task_id}
              accessibilityRole="button"
              accessibilityHint="Opens the task"
              disabled={editing}
              onPress={() => openTask(t.task_id)}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
                minHeight: 44,
                borderTopWidth: i === 0 ? 0 : 1,
                borderTopColor: colors.border,
              }}
            >
              <AppText numberOfLines={1} style={{ flex: 1 }}>
                {t.title}
              </AppText>
              <AppText
                size={12}
                tone={isLateDue(t.due_date) ? "danger" : "muted"}
              >
                {label(t)}
              </AppText>
            </Pressable>
          ))
        )}
      </WidgetBody>
    </WidgetCard>
  );
}

/* ------------------------------------------------------------------- Note */

const NOTE_KEY = "gid.todayNote";

/** A private note kept on this device only. */
export function NoteWidget() {
  const { colors, shape } = useTheme();
  const [text, setText] = useState("");
  const loaded = useRef(false);
  useEffect(() => {
    AsyncStorage.getItem(NOTE_KEY)
      .then((v) => {
        if (v) setText(v);
      })
      .finally(() => {
        loaded.current = true;
      });
  }, []);
  useEffect(() => {
    if (!loaded.current) return;
    const t = setTimeout(() => void AsyncStorage.setItem(NOTE_KEY, text), 400);
    return () => clearTimeout(t);
  }, [text]);
  return (
    <WidgetCard title="Note">
      <TextInput
        value={text}
        onChangeText={setText}
        multiline
        placeholder="Jot something down"
        placeholderTextColor={colors.textMuted}
        accessibilityLabel="Note"
        style={{ minHeight: 60, color: colors.text, fontFamily: shape.bodyFont, fontSize: 15, textAlignVertical: "top", padding: 0 }}
      />
    </WidgetCard>
  );
}

/* ---------------------------------------------------------- Month calendar */

export function CalendarWidget({ onPickDay }: { onPickDay: (d: Date) => void }) {
  const { colors } = useTheme();
  const now = new Date();
  const [offset, setOffset] = useState(0);
  const first = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const key = `${first.getFullYear()}-${String(first.getMonth() + 1).padStart(2, "0")}`;
  const q = useMonth(key);
  const counts = useMemo(
    () => new Map((q.data?.days ?? []).map((d) => [d.date.slice(0, 10), d.count])),
    [q.data],
  );
  const lead = (first.getDay() + 6) % 7;
  const daysIn = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const cells: (Date | null)[] = [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length: daysIn }, (_, i) => new Date(first.getFullYear(), first.getMonth(), i + 1)),
  ];
  const max = Math.max(1, ...counts.values());
  const todayKey = dayKey(now);
  const arrow = (label: string, on: boolean, onPress: () => void) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label === "‹" ? "Previous month" : "Next month"}
      accessibilityState={{ disabled: !on }}
      disabled={!on}
      hitSlop={10}
      onPress={onPress}
    >
      <AppText size={18} tone={on ? "accent" : "muted"} style={{ opacity: on ? 1 : 0.3 }}>
        {label}
      </AppText>
    </Pressable>
  );
  return (
    <WidgetCard title={first.toLocaleDateString(undefined, { month: "long", year: "numeric" })}>
      <View style={{ position: "absolute", right: 14, top: 8, flexDirection: "row", gap: 18 }}>
        {arrow("‹", offset > -24, () => setOffset((o) => o - 1))}
        {arrow("›", offset < 0, () => setOffset((o) => o + 1))}
      </View>
      <View style={{ flexDirection: "row" }}>
        {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
          <AppText key={i} size={11} tone="muted" style={{ flex: 1, textAlign: "center" }}>
            {d}
          </AppText>
        ))}
      </View>
      <WidgetBody loading={q.isPending} error={q.error} onRetry={() => void q.refetch()}>
        <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
          {cells.map((d, i) => {
            if (!d) return <View key={`x${i}`} style={{ width: `${100 / 7}%`, height: 34 }} />;
            const k = dayKey(d);
            const n = counts.get(k) ?? 0;
            const future = k > todayKey;
            const strong = n > 0 && n / max >= 0.5;
            return (
              <Pressable
                key={k}
                accessibilityRole="button"
                accessibilityLabel={`${d.toDateString()}, ${n} done`}
                disabled={future}
                onPress={() => onPickDay(d)}
                style={{ width: `${100 / 7}%`, height: 34, alignItems: "center", justifyContent: "center" }}
              >
                <View
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 14,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: strong ? colors.accent : n > 0 ? colors.accentSubtle : "transparent",
                    borderWidth: k === todayKey ? 1.5 : 0,
                    borderColor: colors.accentText,
                  }}
                >
                  <AppText size={12} style={{ color: strong ? colors.onAccent : n > 0 ? colors.accentText : future ? colors.textMuted : colors.text }}>
                    {d.getDate()}
                  </AppText>
                </View>
              </Pressable>
            );
          })}
        </View>
        <AppText size={12} tone="muted">
          {q.data ? `${q.data.total} done on ${q.data.activeDays} days` : ""}
        </AppText>
      </WidgetBody>
    </WidgetCard>
  );
}
