import { Platform, Pressable, View } from "react-native";
import { router } from "expo-router";
import { AppText } from "@/components/ui";
import { useTheme } from "@/theme/ThemeProvider";

const open = (projectId?: string) =>
  router.push(projectId ? { pathname: "/new-task", params: { projectId } } : "/new-task");

/** iOS: + in the nav bar (the system draws it on glass on iOS 26). */
export function HeaderAddButton({ projectId }: { projectId?: string } = {}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="New task"
      hitSlop={12}
      onPress={() => open(projectId)}
      style={{ paddingHorizontal: 6 }}
    >
      <AppText size={28} style={{ color: colors.accentText, lineHeight: 30 }}>
        +
      </AppText>
    </Pressable>
  );
}

/** Android: Material FAB above the nav bar. Renders nothing on iOS. */
export function Fab({ projectId }: { projectId?: string } = {}) {
  const { colors } = useTheme();
  if (Platform.OS !== "android") return null;
  return (
    <View pointerEvents="box-none" style={{ position: "absolute", right: 16, bottom: 16 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="New task"
        onPress={() => open(projectId)}
        android_ripple={{ color: colors.onAccent, borderless: false }}
        style={{
          width: 56,
          height: 56,
          borderRadius: 16,
          backgroundColor: colors.accent,
          alignItems: "center",
          justifyContent: "center",
          elevation: 6,
        }}
      >
        <AppText size={28} style={{ color: colors.onAccent, lineHeight: 32 }}>
          +
        </AppText>
      </Pressable>
    </View>
  );
}

export const headerAddOption =
  Platform.OS === "ios" ? { headerRight: () => <HeaderAddButton /> } : {};
