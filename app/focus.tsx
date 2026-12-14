import { useMemo, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { AppText, Button } from "@/components/ui";
import { useFocus } from "@/lib/focus";
import { sectionTasks, useTaskList } from "@/lib/queries";
import { useTheme } from "@/theme/ThemeProvider";

const LENGTHS = [15, 25, 45, 60];

/** Start focus: length and an optional task (late and today's open tasks). */
export default function FocusSheet() {
  const { colors, shape } = useTheme();
  const start = useFocus((s) => s.start);
  const list = useTaskList();
  const [minutes, setMinutes] = useState(25);
  const [taskId, setTaskId] = useState<string | undefined>();
  const tasks = useMemo(
    () =>
      sectionTasks(list.data ?? [])
        .filter((s) => s.key === "late" || s.key === "today")
        .flatMap((s) => s.data)
        .slice(0, 8),
    [list.data],
  );

  const chip = (label: string, on: boolean, onPress: () => void, key?: string) => (
    <Pressable
      key={key ?? label}
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      onPress={onPress}
      style={{
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: Math.min(shape.controlRadius, 999),
        borderWidth: 1,
        borderColor: on ? colors.accent : colors.border,
        backgroundColor: on ? colors.accent : colors.raised,
        maxWidth: "100%",
      }}
    >
      <AppText size={14} bold numberOfLines={1} style={{ color: on ? colors.onAccent : colors.text }}>
        {label}
      </AppText>
    </Pressable>
  );

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.surface }} contentContainerStyle={{ padding: 16, gap: 16 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <Pressable accessibilityRole="button" hitSlop={10} onPress={() => router.back()}>
          <AppText tone="accent">Cancel</AppText>
        </Pressable>
        <AppText bold accessibilityRole="header">
          Focus
        </AppText>
        <View style={{ width: 50 }} />
      </View>

      <View style={{ gap: 8 }}>
        <AppText size={13} tone="muted" bold>
          Length
        </AppText>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {LENGTHS.map((m) => chip(`${m} min`, minutes === m, () => setMinutes(m)))}
        </View>
      </View>

      <View style={{ gap: 8 }}>
        <AppText size={13} tone="muted" bold>
          Task (optional)
        </AppText>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {chip("No task", !taskId, () => setTaskId(undefined), "none")}
          {tasks.map((t) => chip(t.title, taskId === t.task_id, () => setTaskId(t.task_id), t.task_id))}
        </View>
        {list.isPending ? (
          <AppText size={12} tone="muted">
            Loading tasks…
          </AppText>
        ) : null}
      </View>

      <Button
        label={`Start ${minutes} min`}
        onPress={() => {
          const t = tasks.find((x) => x.task_id === taskId);
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          void start(minutes, t ? { id: t.task_id, title: t.title } : undefined);
          router.back();
        }}
      />
      <AppText size={12} tone="muted">
        The timer keeps going if you close the app. You get a notification when it ends.
      </AppText>
    </ScrollView>
  );
}
