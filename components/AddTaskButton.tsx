import { Platform, Pressable, Text, View } from "react-native";
import Feather from "@expo/vector-icons/Feather";
import Animated, { LinearTransition } from "react-native-reanimated";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppText } from "@/components/ui";
import { useKeyboardOpen } from "@/components/BottomSheet";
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

const TAB_BAR = 80;

/**
 * Android extended FAB (design B): 56 tall, radius 28, "New task"; collapses to
 * a 56 icon when `extended` is false. Sits 16 above the nav bar and gesture inset.
 * Renders nothing on iOS.
 */
export function Fab({ projectId, extended = true }: { projectId?: string; extended?: boolean } = {}) {
  const { colors, shape } = useTheme();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardOpen();
  // The keyboard would push it to the top of the screen, behind the new-task sheet.
  if (Platform.OS !== "android" || keyboard) return null;
  return (
    <View
      pointerEvents="box-none"
      style={{ position: "absolute", right: 16, bottom: insets.bottom + TAB_BAR + 16, zIndex: 10 }}
    >
      <Animated.View
        layout={LinearTransition.duration(160)}
        style={{ borderRadius: 28, elevation: 6, backgroundColor: colors.accent, overflow: "hidden" }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="New task"
          onPress={() => open(projectId)}
          android_ripple={{ color: colors.onAccent + "33", borderless: false }}
          style={{
            height: 56,
            minWidth: 56,
            paddingLeft: extended ? 16 : 0,
            paddingRight: extended ? 20 : 0,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
          }}
        >
          <Feather name="plus" size={22} color={colors.onAccent} />
          {extended ? (
            <Text style={{ color: colors.onAccent, fontSize: 15, fontFamily: shape.bodyBoldFont }}>New task</Text>
          ) : null}
        </Pressable>
      </Animated.View>
    </View>
  );
}

export const headerAddOption =
  Platform.OS === "ios" ? { headerRight: () => <HeaderAddButton /> } : {};
