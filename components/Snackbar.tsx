import { useEffect } from "react";
import { AccessibilityInfo, Alert, Platform, Pressable, View } from "react-native";
import Animated, { FadeInDown, FadeOut, useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppText } from "@/components/ui";
import { errorMessage } from "@/lib/api/errors";
import { useJustAdded } from "@/lib/justAdded";
import { useUndoAdd } from "@/lib/queries";
import { useTheme } from "@/theme/ThemeProvider";
import { PALETTES } from "@/theme/tokens";

/** Above the tab bar; on Android it fits between the bar and the New task button. */
const ABOVE = Platform.OS === "android" ? 92 : 72;

/** `Added “Buy milk” · Undo`, for 5 s after a task is added. */
export function Snackbar() {
  const { colors, scheme, appTheme } = useTheme();
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const added = useJustAdded((s) => s.added);
  const hide = useJustAdded((s) => s.hide);
  const undo = useUndoAdd();

  useEffect(() => {
    if (added) AccessibilityInfo.announceForAccessibility(`Added ${added.title}. Undo is available.`);
  }, [added]);

  if (!added) return null;
  const canUndo = !!(added.taskId || added.templateId);
  // The bar is the page inverted, so Undo takes the other scheme's accent text.
  const action = PALETTES[appTheme][scheme === "dark" ? "light" : "dark"].accentText;
  return (
    <View
      pointerEvents="box-none"
      style={{ position: "absolute", left: 16, right: 16, bottom: insets.bottom + ABOVE, zIndex: 20 }}
    >
      <Animated.View
        key={added.taskId ?? added.templateId ?? added.title}
        entering={reduce ? undefined : FadeInDown.duration(180)}
        exiting={FadeOut.duration(120)}
        style={{
          minHeight: 48,
          paddingLeft: 16,
          paddingRight: 4,
          borderRadius: 12,
          backgroundColor: colors.text,
          flexDirection: "row",
          alignItems: "center",
          elevation: 6,
        }}
      >
        <AppText size={14} bold numberOfLines={1} style={{ flex: 1, color: colors.surface }}>
          Added “{added.title}”
        </AppText>
        {canUndo ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Undo adding ${added.title}`}
            onPress={() => {
              hide();
              undo.mutate(added, { onError: (e) => Alert.alert("Couldn’t undo", errorMessage(e)) });
            }}
            style={{ minHeight: 48, minWidth: 64, paddingHorizontal: 12, alignItems: "center", justifyContent: "center" }}
          >
            <AppText size={14} bold style={{ color: action }}>
              Undo
            </AppText>
          </Pressable>
        ) : null}
      </Animated.View>
    </View>
  );
}
