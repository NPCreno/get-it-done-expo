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
  type SharedValue,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { AppText, IconButton, Segmented } from "@/components/ui";
import { EditFooter } from "@/components/today/WidgetCard";
import { WIDGETS, type WidgetSlot } from "@/components/today/registry";
import { useTheme } from "@/theme/ThemeProvider";

/**
 * One grid cell. In edit mode it shows a footer (grip, Small/Wide, remove), and can
 * be dragged (hold, then move). Like the web bulletin board: while dragging, the
 * widget shows in the slot it would land in (snapped to the grid, not under the
 * finger) and the others slide aside; the order is saved on release. The parent
 * owns the preview (see Today). Accessibility actions move it without dragging.
 */
export function EditableWidget({
  slot,
  index,
  count,
  width,
  editing,
  rects,
  onDragStart,
  onDragTarget,
  onDragEnd,
  frozen,
  fromIndex,
  target,
  dragging,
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
  /** Grid-relative layout of every cell, by widget id. */
  rects: { current: Map<string, LayoutRectangle> };
  /** Drag: long-press began on this cell. */
  onDragStart: (id: string) => void;
  /** Drag: the finger is over the slot at this index of the frozen order (called only when it changes). */
  onDragTarget: (id: string, to: number) => void;
  /** Cell rects frozen at drag start, in the frozen order (x, y, w, h). Read on the UI thread. */
  frozen: SharedValue<number[][]>;
  /** Index of the dragged cell in the frozen order. */
  fromIndex: SharedValue<number>;
  /** Slot index the preview shows now. */
  target: SharedValue<number>;
  /** Drag: released (commit) or cancelled. */
  onDragEnd: (id: string, commit: boolean) => void;
  /** This cell is the one being dragged. */
  dragging: boolean;
  onMove: (from: number, to: number) => void;
  onRemove: () => void;
  onSize: (size: WidgetSlot["size"]) => void;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  const reduce = useReducedMotion();
  const tilt = useSharedValue(0);
  const lifted = useSharedValue(0);
  const info = WIDGETS[slot.id];

  useEffect(() => {
    // iOS keeps the wiggle; Android (design B) marks edit mode with a dashed outline.
    if (editing && !dragging && !reduce && Platform.OS === "ios") {
      const start = index % 2 === 0 ? 1 : -1;
      tilt.set(
        withRepeat(
        withSequence(withTiming(1.1 * start, { duration: 120 }), withTiming(-1.1 * start, { duration: 120 })),
        -1,
        true,
      ),
      );
    } else {
      cancelAnimation(tilt);
      tilt.set(withTiming(0, { duration: 100 }));
    }
  }, [editing, dragging, reduce, index, tilt]);

  const id = slot.id;
  const start = () => {
    void Haptics.selectionAsync();
    onDragStart(id);
  };
  const retarget = (to: number) => onDragTarget(id, to);
  const finish = (commit: boolean) => onDragEnd(id, commit);

  const pan = Gesture.Pan()
    .enabled(editing)
    .activateAfterLongPress(180)
    .onStart(() => {
      lifted.set(withTiming(1, { duration: 120 }));
      runOnJS(start)();
    })
    .onUpdate((e) => {
      // Hit test on the UI thread against the frozen rects; tell JS only when the slot changes,
      // so the JS thread is never flooded with one call per frame (that was the ~1 s lag).
      const rs = frozen.value;
      const me = rs[fromIndex.value];
      if (!me) return;
      const cx = me[0] + me[2] / 2 + e.translationX;
      const cy = me[1] + me[3] / 2 + e.translationY;
      let to = -1;
      let best = 1e12;
      for (let i = 0; i < rs.length; i++) {
        const r = rs[i];
        const inside = cx >= r[0] && cx <= r[0] + r[2] && cy >= r[1] && cy <= r[1] + r[3];
        const dx = cx - (r[0] + r[2] / 2);
        const dy = cy - (r[1] + r[3] / 2);
        const d = inside ? -1 : dx * dx + dy * dy;
        if (d < best) {
          best = d;
          to = i;
        }
      }
      if (to >= 0 && to !== target.value) {
        target.set(to);
        runOnJS(retarget)(to);
      }
    })
    .onEnd((_e, success) => {
      runOnJS(finish)(success);
    })
    .onFinalize((_e, success) => {
      lifted.set(withTiming(0, { duration: 120 }));
      if (!success) runOnJS(finish)(false);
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

  // Web: the dragged widget is drawn at its preview slot, a little see-through with a shadow.
  const style = useAnimatedStyle(() => ({
    zIndex: lifted.value > 0 ? 10 : 0,
    opacity: 1 - lifted.value * 0.1,
    transform: [{ scale: 1 + lifted.value * 0.02 }, { rotate: `${lifted.value > 0 ? 0 : tilt.value}deg` }],
    shadowOpacity: lifted.value * 0.18,
    elevation: lifted.value * 8,
  }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View
        // Every cell, the dragged one too, slides to its preview slot in 150 ms (web: transition 150).
        layout={LinearTransition.duration(150)}
        onLayout={(e) => {
          rects.current.set(slot.id, e.nativeEvent.layout);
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
