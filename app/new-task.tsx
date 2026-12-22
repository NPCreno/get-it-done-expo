import { useMemo, useState } from "react";
import { Platform, Pressable, ScrollView, TextInput, View } from "react-native";
import DateTimePicker, { type DateTimePickerEvent } from "@react-native-community/datetimepicker";
import * as Haptics from "expo-haptics";
import { router, useLocalSearchParams } from "expo-router";
import Feather from "@expo/vector-icons/Feather";
import { AppText, Chip, Field } from "@/components/ui";
import { SheetHeader, SheetPrimary, SheetRow } from "@/components/Sheet";
import { errorMessage } from "@/lib/api/errors";
import { WEEKDAYS, type RepeatEvery, type TaskPriority } from "@/lib/api/tasks";
import { addDays, dueLabel, startOfDay } from "@/lib/dates";
import { useCreateTask, useMyProjects, useProjectsOverview } from "@/lib/queries";
import { useTheme } from "@/theme/ThemeProvider";

type When = "today" | "tomorrow" | "pick" | "none";
const PRIORITIES: TaskPriority[] = ["Low", "Medium", "High"];
type Repeat = "never" | RepeatEvery;
const REPEATS: { value: Repeat; label: string }[] = [
  { value: "never", label: "Never" },
  { value: "Day", label: "Daily" },
  { value: "Week", label: "Weekly" },
  { value: "Month", label: "Monthly" },
];
const SHORT_DAY: Record<string, string> = {
  Monday: "Mon",
  Tuesday: "Tue",
  Wednesday: "Wed",
  Thursday: "Thu",
  Friday: "Fri",
  Saturday: "Sat",
  Sunday: "Sun",
};
function ordinal(n: number): string {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return `${n}${n % 10 === 1 ? "st" : n % 10 === 2 ? "nd" : n % 10 === 3 ? "rd" : "th"}`;
}

/** Weekday name of a date, Monday-first names as the API wants. */
const weekdayOf = (d: Date) => WEEKDAYS[(d.getDay() + 6) % 7];

/** New task: native sheet (iOS form sheet at medium detent, Android Material bottom sheet, design B). */
const android = Platform.OS === "android";

export default function NewTaskSheet() {
  const { colors, shape } = useTheme();
  const create = useCreateTask();
  const projects = useMyProjects();
  const overview = useProjectsOverview();
  const params = useLocalSearchParams<{ projectId?: string; repeat?: string }>();
  const [title, setTitle] = useState("");
  const [when, setWhen] = useState<When>("today");
  const [picked, setPicked] = useState(() => addDays(startOfDay(new Date()), 2));
  const [showPicker, setShowPicker] = useState(false);
  const [priority, setPriority] = useState<TaskPriority>("Medium");
  const [projectId, setProjectId] = useState<string | undefined>(params.projectId || undefined);
  const [projectsOpen, setProjectsOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Repeating (web: Repeat every / days / start / end). Priority is always Medium for repeats on the server.
  const [repeat, setRepeat] = useState<Repeat>(params.repeat ? "Day" : "never");
  const [days, setDays] = useState<string[]>(() => [weekdayOf(new Date())]);
  const [endsOn, setEndsOn] = useState<Date | null>(null);
  const [showEndPicker, setShowEndPicker] = useState(false);
  const repeating = repeat !== "never";

  const trimmed = title.trim();
  const valid = trimmed.length >= 2 && trimmed.length <= 100;
  // My projects plus shared active ones, so a task can go on any board I can add to.
  const choices = useMemo(() => {
    const mine = (projects.data ?? []).map((p) => ({ project_id: p.project_id, title: p.title }));
    const shared = (overview.data?.shared ?? [])
      .filter((p) => p.status === "active" && !mine.some((m) => m.project_id === p.project_id))
      .map((p) => ({ project_id: p.project_id, title: p.title }));
    return [...mine, ...shared];
  }, [projects.data, overview.data]);
  const projectName = useMemo(
    () => (projectId ? choices.find((p) => p.project_id === projectId)?.title || "Project" : "Inbox"),
    [choices, projectId],
  );

  const due = (): Date | undefined => {
    const today = startOfDay(new Date());
    if (when === "today") return today;
    if (when === "tomorrow") return addDays(today, 1);
    if (when === "pick") return startOfDay(picked);
    return undefined;
  };

  const submit = () => {
    if (!valid) {
      setError("Give the task a title of 2 to 100 characters.");
      return;
    }
    const start = due() ?? startOfDay(new Date());
    if (repeating && repeat === "Week" && days.length === 0) {
      setError("Pick at least one day for a weekly repeat.");
      return;
    }
    if (repeating && endsOn && startOfDay(endsOn) < start) {
      setError("The end date is before the start date.");
      return;
    }
    setError(null);
    create.mutate(
      repeating
        ? {
            title: trimmed,
            priority: "Medium",
            project_id: projectId,
            repeat: {
              every: repeat,
              days: repeat === "Week" ? WEEKDAYS.filter((d) => days.includes(d)) : undefined,
              start: start.toISOString(),
              end: endsOn ? startOfDay(endsOn).toISOString() : undefined,
            },
          }
        : {
            title: trimmed,
            priority,
            project_id: projectId,
            due_date: due()?.toISOString(),
          },
      {
        onSuccess: () => {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          router.back();
        },
        onError: (e) => setError(errorMessage(e)),
      },
    );
  };

  const onPick = (e: DateTimePickerEvent, d?: Date) => {
    if (Platform.OS === "android") setShowPicker(false);
    if (e.type === "set" && d) {
      setPicked(d);
      setWhen("pick");
    }
  };

  const chip = (label: string, on: boolean, onPress: () => void) => (
    <Chip key={label} label={label} selected={on} onPress={onPress} />
  );

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.sheet }}
      contentContainerStyle={{ padding: android ? 20 : 16, paddingTop: android ? 12 : 16, gap: 12 }}
      keyboardShouldPersistTaps="handled"
    >
      <SheetHeader
        title={repeating ? "New repeating task" : "New task"}
        action={create.isPending ? "Adding…" : "Add"}
        onAction={submit}
        actionDisabled={!valid || create.isPending}
      />

      {android ? (
        <Field
          label="Task"
          autoFocus
          value={title}
          onChangeText={setTitle}
          placeholder="What needs doing?"
          returnKeyType="done"
          onSubmitEditing={submit}
          maxLength={100}
          error={error}
        />
      ) : (
        <>
          <TextInput
            autoFocus
            value={title}
            onChangeText={setTitle}
            placeholder="Task"
            placeholderTextColor={colors.textMuted}
            accessibilityLabel="Task title"
            returnKeyType="done"
            onSubmitEditing={submit}
            maxLength={100}
            style={{
              fontSize: 20,
              fontFamily: shape.bodyBoldFont,
              color: colors.text,
              paddingVertical: 10,
              borderBottomWidth: 1,
              borderBottomColor: colors.border,
            }}
          />
          {error ? (
            <AppText size={13} tone="danger">
              {error}
            </AppText>
          ) : null}
        </>
      )}

      <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 8 }}>
        {chip("Today", when === "today", () => setWhen("today"))}
        {chip("Tomorrow", when === "tomorrow", () => setWhen("tomorrow"))}
        {chip(when === "pick" ? dueLabel(startOfDay(picked).toISOString()) : "Pick date", when === "pick", () => {
          setWhen("pick");
          setShowPicker(true);
        })}
        {repeating ? null : chip("No date", when === "none", () => setWhen("none"))}
      </View>
      {showPicker && Platform.OS === "ios" ? (
        <DateTimePicker
          value={picked}
          mode="date"
          display="inline"
          minimumDate={startOfDay(new Date())}
          accentColor={colors.accent}
          onChange={onPick}
        />
      ) : null}
      {showPicker && android ? (
        <DateTimePicker value={picked} mode="date" minimumDate={startOfDay(new Date())} onChange={onPick} />
      ) : null}

      <View>
        <AppText size={13} tone="muted" bold>
          Repeat
        </AppText>
        <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 8 }}>
          {REPEATS.map((r) =>
            chip(r.label, repeat === r.value, () => {
              setRepeat(r.value);
              if (r.value !== "never" && when === "none") setWhen("today");
            }),
          )}
        </View>
        {repeat === "Week" ? (
          <View accessibilityLabel="Repeat on" style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 6 }}>
            {WEEKDAYS.map((d) => (
              <Chip
                key={d}
                label={SHORT_DAY[d]}
                check={false}
                selected={days.includes(d)}
                onPress={() => setDays((cur) => (cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d]))}
              />
            ))}
          </View>
        ) : null}
        {repeating ? (
          <>
            <AppText size={13} tone="muted">
              Starts {dueLabel((due() ?? startOfDay(new Date())).toISOString()) || "today"}
              {repeat === "Month" ? `, then on the ${ordinal((due() ?? new Date()).getDate())} of each month` : ""}. It
              shows in Repeating as one row.
            </AppText>
            <AppText size={13} tone="muted" bold style={{ marginTop: 8 }}>
              Ends
            </AppText>
            <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 8 }}>
              {chip("Never", !endsOn, () => setEndsOn(null))}
              {chip(endsOn ? `On ${dueLabel(startOfDay(endsOn).toISOString())}` : "On a date", !!endsOn, () =>
                setShowEndPicker(true),
              )}
            </View>
            {showEndPicker ? (
              <DateTimePicker
                value={endsOn ?? addDays(due() ?? startOfDay(new Date()), 30)}
                mode="date"
                display={android ? undefined : "inline"}
                minimumDate={due() ?? startOfDay(new Date())}
                accentColor={colors.accent}
                onChange={(e, d) => {
                  setShowEndPicker(false);
                  if (e.type === "set" && d) setEndsOn(d);
                }}
              />
            ) : null}
          </>
        ) : null}
      </View>

      {repeating ? null : (
        <View>
          <AppText size={13} tone="muted" bold>
            Priority
          </AppText>
          <View style={{ flexDirection: "row", columnGap: 8 }}>
            {PRIORITIES.map((p) => chip(p, priority === p, () => setPriority(p)))}
          </View>
        </View>
      )}

      <View>
        <SheetRow label="Project" value={projectName} onPress={() => setProjectsOpen((v) => !v)} expanded={projectsOpen} />
        {projectsOpen ? (
          <View style={{ paddingBottom: 8 }}>
            {[{ project_id: undefined as string | undefined, title: "Inbox" as string | null }, ...choices].map((p) => {
              const on = p.project_id === projectId;
              return (
                <Pressable
                  key={p.project_id ?? "inbox"}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  onPress={() => {
                    setProjectId(p.project_id);
                    setProjectsOpen(false);
                  }}
                  android_ripple={{ color: colors.tone }}
                  style={{ minHeight: 48, paddingLeft: 32, paddingRight: 4, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}
                >
                  <AppText bold={on} tone={on ? "accent" : "default"}>
                    {p.title || "Untitled"}
                  </AppText>
                  {on ? <Feather name="check" size={18} color={colors.accentText} /> : null}
                </Pressable>
              );
            })}
            {projects.isPending ? (
              <AppText size={13} tone="muted" style={{ paddingLeft: 32 }}>
                Loading projects…
              </AppText>
            ) : null}
          </View>
        ) : null}
      </View>

      <SheetPrimary label="Add task" onPress={submit} loading={create.isPending} disabled={!valid} />
    </ScrollView>
  );
}
