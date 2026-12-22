import { useMemo, useState } from "react";
import { Platform, Pressable, ScrollView, TextInput, View } from "react-native";
import DateTimePicker, { type DateTimePickerEvent } from "@react-native-community/datetimepicker";
import * as Haptics from "expo-haptics";
import { router, useLocalSearchParams } from "expo-router";
import Feather from "@expo/vector-icons/Feather";
import { AppText, Chip, Field } from "@/components/ui";
import { SheetHeader, SheetPrimary, SheetRow } from "@/components/Sheet";
import { errorMessage } from "@/lib/api/errors";
import type { TaskPriority } from "@/lib/api/tasks";
import { addDays, dueLabel, startOfDay } from "@/lib/dates";
import { useCreateTask, useMyProjects, useProjectsOverview } from "@/lib/queries";
import { useTheme } from "@/theme/ThemeProvider";

type When = "today" | "tomorrow" | "pick" | "none";
const PRIORITIES: TaskPriority[] = ["Low", "Medium", "High"];

/** New task: native sheet (iOS form sheet at medium detent, Android Material bottom sheet, design B). */
const android = Platform.OS === "android";

export default function NewTaskSheet() {
  const { colors, shape } = useTheme();
  const create = useCreateTask();
  const projects = useMyProjects();
  const overview = useProjectsOverview();
  const params = useLocalSearchParams<{ projectId?: string }>();
  const [title, setTitle] = useState("");
  const [when, setWhen] = useState<When>("today");
  const [picked, setPicked] = useState(() => addDays(startOfDay(new Date()), 2));
  const [showPicker, setShowPicker] = useState(false);
  const [priority, setPriority] = useState<TaskPriority>("Medium");
  const [projectId, setProjectId] = useState<string | undefined>(params.projectId || undefined);
  const [projectsOpen, setProjectsOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
    setError(null);
    create.mutate(
      {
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
        title="New task"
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
        {chip("No date", when === "none", () => setWhen("none"))}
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
          Priority
        </AppText>
        <View style={{ flexDirection: "row", columnGap: 8 }}>
          {PRIORITIES.map((p) => chip(p, priority === p, () => setPriority(p)))}
        </View>
      </View>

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
