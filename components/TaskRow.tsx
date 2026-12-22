import { useRef } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import ReanimatedSwipeable, {
  type SwipeableMethods,
} from "react-native-gesture-handler/ReanimatedSwipeable";
import * as Haptics from "expo-haptics";
import Feather from "@expo/vector-icons/Feather";
import { AppText } from "@/components/ui";
import type { RepeatRowInfo } from "@/lib/repeating";
import { dueLabel, isLateDue } from "@/lib/dates";
import type { Task } from "@/lib/api/tasks";
import { useTheme } from "@/theme/ThemeProvider";

function Check({ on }: { on: boolean }) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.check,
        {
          borderColor: on ? colors.completed : colors.borderStrong,
          backgroundColor: on ? colors.completed : "transparent",
        },
      ]}
    >
      {on ? (
        <AppText size={13} bold style={{ color: colors.onAccent, lineHeight: 15 }}>
          ✓
        </AppText>
      ) : null}
    </View>
  );
}

/**
 * One task. Tap the circle to check it off. Swipe left for Done and Delete
 * (the design's iOS row actions; Android gets the same gesture).
 */
export function TaskRow({
  task,
  onToggle,
  onDelete,
  repeat,
}: {
  task: Pick<Task, "task_id" | "title" | "status" | "due_date" | "priority"> & { project_title?: string | null };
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
        accessibilityActions={[
          ...(canCheck ? [{ name: "activate", label: done ? "Mark not done" : "Mark done" }] : []),
          { name: "delete", label: "Delete" },
        ]}
        onAccessibilityAction={(e) => {
          if (e.nativeEvent.actionName === "delete") onDelete();
          else onToggle(!done);
        }}
      >
        {canCheck ? (
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: done }}
            accessibilityLabel={task.title}
            hitSlop={12}
            onPress={() => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              onToggle(!done);
            }}
          >
            <Check on={done} />
          </Pressable>
        ) : (
          <View
            accessible
            accessibilityLabel={`${task.title}: not due today`}
            style={[styles.check, { borderColor: colors.borderStrong, borderStyle: "dashed", opacity: 0.7 }]}
          />
        )}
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
      </View>
    </ReanimatedSwipeable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    minHeight: 56,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  check: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  action: { width: 84, alignItems: "center", justifyContent: "center" },
});
