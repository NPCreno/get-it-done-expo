import { Stack } from "expo-router";
import { headerAddOption } from "@/components/AddTaskButton";
import { tabStackOptions } from "@/components/stackOptions";
import { useTheme } from "@/theme/ThemeProvider";

export default function TodayStack() {
  const theme = useTheme();
  return (
    <Stack screenOptions={tabStackOptions(theme)}>
      <Stack.Screen name="index" options={{ title: "Today", ...headerAddOption }} />
    </Stack>
  );
}
