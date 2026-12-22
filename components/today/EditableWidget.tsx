import { useEffect, type ReactNode } from "react";
import { Platform, View, type LayoutRectangle } from "react-native";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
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
import { AppText, IconButton, Segmented } from "@/components/ui";
import { EditFooter } from "@/components/today/WidgetCard";
import { WIDGETS, type WidgetSlot } from "@/components/today/registry";
import { useTheme } from "@/theme/ThemeProvider";

/**
 * One grid cell. In edit mode it shows a footer (grip, Small/Wide, remove), and can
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
    // iOS keeps the wiggle; Android (design B) marks edit mode with a dashed outline.
    if (editing && !reduce && Platform.OS === "ios") {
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

  const wide = slot.size === "wide";
  const sizeToggle =
    info.sizes.length > 1 ? (
      <Segmented
        compact={wide}
        label="Size"
        value={slot.size}
        onChange={onSize}
        options={info.sizes.map((s) => ({ value: s, label: s === "small" ? "Small" : "Wide" }))}
      />
    ) : (
      <AppText size={13} tone="muted" bold>
        {slot.size === "small" ? "Small only" : "Wide only"}
      </AppText>
    );
  const grip = (
    <View
      accessible
      accessibilityLabel="Hold and drag to reorder"
      style={{ width: 48, height: 48, alignItems: "center", justifyContent: "center" }}
    >
      <MaterialIcons name="drag-indicator" size={22} color={colors.textMuted} />
    </View>
  );
  const remove = (
    <IconButton name="minus" label={`Remove ${info.name}`} onPress={onRemove} color={colors.danger} disc={32} size={18} />
  );
  // Design B edit footer: grip 48 · size toggle 40 in 48 · remove 48, above a 1 dp line.
  // Small cells are too narrow for one row, so the toggle gets its own row.
  const footer = (
    <View style={{ marginHorizontal: -8, marginBottom: -8, paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.border, gap: 4 }}>
      {wide ? (
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          {grip}
          {sizeToggle}
          {remove}
        </View>
      ) : (
        <>
          <View style={{ paddingHorizontal: 8 }}>{sizeToggle}</View>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            {grip}
            {remove}
          </View>
        </>
      )}
    </View>
  );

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
        <EditFooter.Provider value={editing ? footer : null}>
          <View style={{ flexGrow: 1 }}>{children}</View>
        </EditFooter.Provider>
      </Animated.View>
    </GestureDetector>
  );
}
