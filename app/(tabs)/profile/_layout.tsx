import { Stack } from "expo-router";
import { tabStackOptions } from "@/components/stackOptions";
import { useTheme } from "@/theme/ThemeProvider";

export default function ProfileStack() {
  const theme = useTheme();
  return (
    <Stack screenOptions={tabStackOptions(theme)}>
      <Stack.Screen name="index" options={{ title: "Profile" }} />
    </Stack>
  );
}
