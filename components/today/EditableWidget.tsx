import { useEffect, type ReactNode } from "react";
import { Pressable, View, type LayoutRectangle } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  LinearTransition,
  cancelAnimation,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { AppText } from "@/components/ui";
import { WIDGETS, type WidgetSlot } from "@/components/today/registry";
import { useTheme } from "@/theme/ThemeProvider";

/**
 * One grid cell. In edit mode it wiggles, shows remove and Small/Wide, and can
 * be dragged (hold, then move) to a new place. Accessibility actions move it
 * earlier or later without dragging.
 */
export function EditableWidget({
  slot,
  index,
  count,
  width,
  editing,
  rects,
  onMove,
  onRemove,
  onSize,
  children,
}: {
  slot: WidgetSlot;
  index: number;
  count: number;
  width: number | "100%";
  editing: boolean;
  /** Grid-relative layout of every cell, by index. */
  rects: { current: (LayoutRectangle | undefined)[] };
  onMove: (from: number, to: number) => void;
  onRemove: () => void;
  onSize: (size: WidgetSlot["size"]) => void;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  const reduce = useReducedMotion();
  const tilt = useSharedValue(0);
  const dx = useSharedValue(0);
  const dy = useSharedValue(0);
  const lifted = useSharedValue(0);
  const info = WIDGETS[slot.id];

  useEffect(() => {
    if (editing && !reduce) {
      const start = index % 2 === 0 ? 1 : -1;
      tilt.value = withRepeat(
        withSequence(withTiming(1.1 * start, { duration: 120 }), withTiming(-1.1 * start, { duration: 120 })),
        -1,
        true,
      );
    } else {
      cancelAnimation(tilt);
      tilt.value = withTiming(0, { duration: 100 });
    }
  }, [editing, reduce, index, tilt]);

  // Runs on the JS thread: the cell rects live in a JS ref.
  const drop = (fromIndex: number, tx: number, ty: number) => {
    const me = rects.current[fromIndex];
    if (!me) return;
    const cx = me.x + me.width / 2 + tx;
    const cy = me.y + me.height / 2 + ty;
    let best = fromIndex;
    let bestDist = Number.MAX_VALUE;
    rects.current.forEach((r, i) => {
      if (!r) return;
      const inside = cx >= r.x && cx <= r.x + r.width && cy >= r.y && cy <= r.y + r.height;
      const d = inside ? -1 : Math.hypot(cx - (r.x + r.width / 2), cy - (r.y + r.height / 2));
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    });
    if (best !== fromIndex) {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      onMove(fromIndex, best);
    }
  };

  const lift = () => void Haptics.selectionAsync();

  const pan = Gesture.Pan()
    .enabled(editing)
    .activateAfterLongPress(180)
    .onStart(() => {
      lifted.value = withTiming(1, { duration: 120 });
      runOnJS(lift)();
    })
    .onUpdate((e) => {
      dx.value = e.translationX;
      dy.value = e.translationY;
    })
    .onEnd((e) => {
      runOnJS(drop)(index, e.translationX, e.translationY);
    })
    .onFinalize(() => {
      dx.value = 0;
      dy.value = 0;
      lifted.value = withTiming(0, { duration: 120 });
    });

  const style = useAnimatedStyle(() => ({
    zIndex: lifted.value > 0 ? 10 : 0,
    transform: [
      { translateX: dx.value },
      { translateY: dy.value },
      { scale: 1 + lifted.value * 0.04 },
      { rotate: `${lifted.value > 0 ? 0 : tilt.value}deg` },
    ],
    shadowOpacity: lifted.value * 0.18,
  }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View
        layout={LinearTransition.duration(180)}
        onLayout={(e) => {
          rects.current[index] = e.nativeEvent.layout;
        }}
        style={[{ width, shadowColor: "#000", shadowRadius: 12, shadowOffset: { width: 0, height: 6 } }, style]}
        accessibilityActions={
          editing
            ? [
                ...(index > 0 ? [{ name: "earlier", label: "Move earlier" }] : []),
                ...(index < count - 1 ? [{ name: "later", label: "Move later" }] : []),
                { name: "remove", label: "Remove widget" },
              ]
            : undefined
        }
        onAccessibilityAction={(e) => {
          const a = e.nativeEvent.actionName;
          if (a === "earlier") onMove(index, index - 1);
          else if (a === "later") onMove(index, index + 1);
          else if (a === "remove") onRemove();
        }}
      >
        <View pointerEvents={editing ? "none" : "auto"} style={{ flexGrow: 1 }}>
          {children}
        </View>
        {editing ? (
          <>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Remove ${info.name}`}
              hitSlop={8}
              onPress={onRemove}
              style={{
                position: "absolute",
                top: -8,
                left: -8,
                width: 26,
                height: 26,
                borderRadius: 13,
                backgroundColor: colors.borderStrong,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <AppText bold size={16} style={{ color: colors.surface, lineHeight: 18 }}>
                −
              </AppText>
            </Pressable>
            <View style={{ position: "absolute", right: 10, bottom: 10, flexDirection: "row", gap: 4 }}>
              {info.sizes.length > 1 ? (
                info.sizes.map((s) => (
                  <Pressable
                    key={s}
                    accessibilityRole="button"
                    accessibilityState={{ selected: slot.size === s }}
                    onPress={() => onSize(s)}
                    style={{
                      paddingHorizontal: 10,
                      paddingVertical: 4,
                      borderRadius: 999,
                      backgroundColor: slot.size === s ? colors.accent : colors.sunken,
                    }}
                  >
                    <AppText size={12} bold style={{ color: slot.size === s ? colors.onAccent : colors.text }}>
                      {s === "small" ? "Small" : "Wide"}
                    </AppText>
                  </Pressable>
                ))
              ) : (
                <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: colors.sunken }}>
                  <AppText size={12} tone="muted" bold>
                    {slot.size === "small" ? "Small" : "Wide"}
                  </AppText>
                </View>
              )}
            </View>
          </>
        ) : null}
      </Animated.View>
    </GestureDetector>
  );
}
