import { useEffect } from "react";
import { StyleSheet } from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { useJustAdded } from "@/lib/justAdded";
import { useTheme } from "@/theme/ThemeProvider";

/** True for the row of the task that was just added. */
export function useIsJustAdded(taskId: string, templateId?: string | null): boolean {
  return useJustAdded(
    (s) => !!s.glow && ((!!templateId && s.glow.templateId === templateId) || s.glow.taskId === taskId),
  );
}

/** 1.2 s accent outline over the row. Reduced motion: a still outline, no pulse. */
export function JustAddedGlow({ on, radius = 12 }: { on: boolean; radius?: number }) {
  const { colors } = useTheme();
  const reduce = useReducedMotion();
  const o = useSharedValue(0);
  useEffect(() => {
    if (!on) return;
    o.set(
      reduce
        ? withSequence(withTiming(1, { duration: 0 }), withDelay(1200, withTiming(0, { duration: 0 })))
        : withSequence(withTiming(1, { duration: 200 }), withDelay(700, withTiming(0, { duration: 300 }))),
    );
  }, [on, o, reduce]);
  const style = useAnimatedStyle(() => ({ opacity: o.get() }));
  if (!on) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { borderWidth: 2, borderColor: colors.accent, borderRadius: radius }, style]}
    />
  );
}
