import { Alert } from "react-native";

/**
 * Delete for a repeating task, like the web's RecurringDeleteConfirm: just
 * this copy, or this and every repeat still to come (done copies stay).
 */
export function confirmRepeatDelete(
  title: string,
  hasToday: boolean,
  run: { one: () => void; all: () => void },
) {
  Alert.alert(
    "Delete repeating task?",
    `“${title}” repeats. Done copies stay in your history.`,
    [
      { text: "Cancel", style: "cancel" },
      ...(hasToday ? [{ text: "Only this task", onPress: run.one }] : []),
      { text: "This and every repeat", style: "destructive" as const, onPress: run.all },
    ],
  );
}
