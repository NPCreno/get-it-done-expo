import { useRef } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import ReanimatedSwipeable, {
  type SwipeableMethods,
} from "react-native-gesture-handler/ReanimatedSwipeable";
import * as Haptics from "expo-haptics";
import Feather from "@expo/vector-icons/Feather";
import { AppText } from "@/components/ui";
import { router } from "expo-router";
import { DoneCheck, NotDueCheck } from "@/components/DoneCheck";
import { JustAddedGlow, useIsJustAdded } from "@/components/JustAddedGlow";
import type { RepeatRowInfo } from "@/lib/repeating";
import { dueLabel, isLateDue } from "@/lib/dates";
import type { Task } from "@/lib/api/tasks";
import { useTheme } from "@/theme/ThemeProvider";

export const openTask = (taskId: string) => router.push({ pathname: "/edit-task", params: { taskId } });

/**
 * One task. Tap the circle to check it off, the row to edit it. Swipe left for Done and Delete
 * (the design's iOS row actions; Android gets the same gesture).
 */
export function TaskRow({
  task,
  onToggle,
  onDelete,
  repeat,
}: {
  task: Pick<Task, "task_id" | "title" | "status" | "due_date" | "priority"> & {
    project_title?: string | null;
    template_id?: string | null;
  };
  onToggle: (done: boolean) => void;
  onDelete: () => void;
  /** A repeating row (web design B): badge, "Today" / "Next Thu 17", missed count; check only when due today. */
  repeat?: RepeatRowInfo;
}) {
  const { colors } = useTheme();
  const swipe = useRef<SwipeableMethods>(null);
  const done = task.status === "Complete";
  const late = !done && !repeat && isLateDue(task.due_date);
  const when = dueLabel(task.due_date);
  const canCheck = !repeat || repeat.dueToday;
  const glow = useIsJustAdded(task.task_id, repeat?.templateId ?? task.template_id);
  const actions = {
    accessibilityActions: [
      ...(canCheck ? [{ name: "toggle", label: done ? "Mark not done" : "Mark done" }] : []),
      { name: "delete", label: "Delete" },
    ],
    onAccessibilityAction: (e: { nativeEvent: { actionName: string } }) => {
      if (e.nativeEvent.actionName === "delete") onDelete();
      else if (e.nativeEvent.actionName === "toggle") onToggle(!done);
    },
  };

  const action = (label: string, bg: string, onPress: () => void) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label} ${task.title}`}
      onPress={() => {
        swipe.current?.close();
        onPress();
      }}
      style={[styles.action, { backgroundColor: bg }]}
    >
      <AppText bold size={14} style={{ color: "#FFFFFF" }}>
        {label}
      </AppText>
    </Pressable>
  );

  return (
    <ReanimatedSwipeable
      ref={swipe}
      friction={2}
      rightThreshold={40}
      overshootRight={false}
      onSwipeableWillOpen={() => void Haptics.selectionAsync()}
      renderRightActions={() => (
        <View style={{ flexDirection: "row" }}>
          {canCheck ? action(done ? "Undo" : "Done", colors.completed, () => onToggle(!done)) : null}
          {action("Delete", colors.danger, onDelete)}
        </View>
      )}
    >
      <View
        style={[styles.row, { backgroundColor: colors.raised, borderBottomColor: colors.border }]}
      >
        {canCheck ? (
          <DoneCheck done={done} title={task.title} onToggle={() => onToggle(!done)} />
        ) : (
          <NotDueCheck title={task.title} />
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityHint="Opens the task"
          {...actions}
          onPress={() => openTask(task.task_id)}
          style={styles.open}
        >
          <View style={{ flex: 1, gap: 2 }}>
          <AppText
            numberOfLines={2}
            style={done ? { textDecorationLine: "line-through", color: colors.textMuted } : undefined}
          >
            {task.title}
          </AppText>
          {repeat ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 6, rowGap: 2 }}>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 3,
                  height: 20,
                  paddingHorizontal: 6,
                  borderRadius: 10,
                  backgroundColor: colors.soft,
                }}
              >
                <Feather name="repeat" size={11} color={colors.accentText} />
                <AppText size={12} bold tone="accent">
                  {repeat.badge}
                </AppText>
              </View>
              <AppText size={12} tone={repeat.accent ? "accent" : "muted"} bold={repeat.accent}>
                {repeat.when}
              </AppText>
              {repeat.missed > 0 ? (
                <AppText size={12} tone="danger" bold>
                  · {repeat.missed} missed
                </AppText>
              ) : null}
              {task.project_title ? (
                <AppText size={12} tone="muted" numberOfLines={1}>
                  · {task.project_title}
                </AppText>
              ) : null}
            </View>
          ) : task.project_title ? (
            <AppText size={12} tone="muted" numberOfLines={1}>
              {task.project_title}
            </AppText>
          ) : null}
        </View>
        {task.due_date && !repeat ? (
          <AppText size={12} tone={late ? "danger" : "muted"}>
            {when}
          </AppText>
        ) : null}
        {task.priority === "High" && !done ? (
          <View
            accessibilityLabel="High priority"
            style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: colors.warning }}
          />
        ) : null}
        </Pressable>
        <JustAddedGlow on={glow} />
      </View>
    </ReanimatedSwipeable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingLeft: 8,
    paddingRight: 16,
    paddingVertical: 6,
    minHeight: 60,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  open: { flex: 1, minHeight: 48, flexDirection: "row", alignItems: "center", gap: 8 },
  action: { width: 84, alignItems: "center", justifyContent: "center" },
});
