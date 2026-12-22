import { useEffect, useRef, useState, type ReactNode } from "react";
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
 * be dragged (hold, then move). The grid reflows live while dragging: as soon as
 * the finger is over another cell, the dragged widget takes that place and the
 * others slide aside. Accessibility actions move it earlier or later without dragging.
 */
export function EditableWidget({
  slot,
  index,
  count,
  width,
  editing,
  rects,
  ids,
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
  /** Grid-relative layout of every cell, by widget id (ids keep a cell's rect right after reorders). */
  rects: { current: Map<string, LayoutRectangle> };
  /** Current order of widget ids. */
  ids: readonly string[];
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
  // Shift of this cell's own layout since the drag began (it moves as others reflow).
  const ox = useSharedValue(0);
  const oy = useSharedValue(0);
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ start: LayoutRectangle; lastSwap: number; lastTarget: string | null } | null>(null);
  const live = useRef({ index, ids });
  live.current = { index, ids };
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
  const begin = () => {
    const start = rects.current.get(slot.id);
    if (!start) return;
    drag.current = { start, lastSwap: 0, lastTarget: null };
    ox.value = 0;
    oy.value = 0;
    setDragging(true);
    void Haptics.selectionAsync();
  };

  /** Finger moved: if it is over another cell, take that cell's place now. */
  const hover = (tx: number, ty: number) => {
    const d = drag.current;
    if (!d) return;
    const cx = d.start.x + d.start.width / 2 + tx;
    const cy = d.start.y + d.start.height / 2 + ty;
    const { index: from, ids: order } = live.current;
    let target: string | null = null;
    for (const id of order) {
      if (id === slot.id) continue;
      const r = rects.current.get(id);
      if (r && cx >= r.x && cx <= r.x + r.width && cy >= r.y && cy <= r.y + r.height) {
        target = id;
        break;
      }
    }
    if (!target) return;
    // Damp ping-pong between two cells of different sizes.
    const now = Date.now();
    if (target === d.lastTarget && now - d.lastSwap < 300) return;
    const to = order.indexOf(target);
    if (to < 0 || to === from) return;
    d.lastTarget = target;
    d.lastSwap = now;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onMove(from, to);
  };

  const end = () => {
    drag.current = null;
    setDragging(false);
  };

  const pan = Gesture.Pan()
    .enabled(editing)
    .activateAfterLongPress(180)
    .onStart(() => {
      lifted.value = withTiming(1, { duration: 120 });
      runOnJS(begin)();
    })
    .onUpdate((e) => {
      dx.value = e.translationX - ox.value;
      dy.value = e.translationY - oy.value;
      runOnJS(hover)(e.translationX, e.translationY);
    })
    .onFinalize(() => {
      dx.value = withTiming(0, { duration: 160 });
      dy.value = withTiming(0, { duration: 160 });
      ox.value = 0;
      oy.value = 0;
      lifted.value = withTiming(0, { duration: 120 });
      runOnJS(end)();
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
        // The dragged cell jumps to its new slot (the finger hides it); the others slide.
        layout={dragging ? undefined : LinearTransition.duration(180)}
        onLayout={(e) => {
          const r = e.nativeEvent.layout;
          rects.current.set(slot.id, r);
          const d = drag.current;
          if (d) {
            // Keep the dragged widget under the finger after it changed place.
            ox.value = r.x - d.start.x;
            oy.value = r.y - d.start.y;
          }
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
