import { useEffect, useRef, useState } from "react";
import { Pressable, TextInput, View, type TextInputInstance } from "react-native";
import Feather from "@expo/vector-icons/Feather";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import * as Haptics from "expo-haptics";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import ReanimatedSwipeable from "react-native-gesture-handler/ReanimatedSwipeable";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { AppText } from "@/components/ui";
import { DoneCheck } from "@/components/DoneCheck";
import { TITLE_MAX, TITLE_MIN, type DraftSubtask } from "@/lib/taskDraft";
import { useTheme } from "@/theme/ThemeProvider";

const ROW = 52;

let seq = 0;
export const newSubtask = (title: string): DraftSubtask => ({ key: `new-${++seq}`, title: title.trim(), done: false });

const moved = <T,>(rows: T[], from: number, to: number): T[] => {
  const next = [...rows];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
};

/** Checks, drag handle to reorder, swipe left to delete, inline add (Enter makes the next one). */
export function SubtaskList({
  rows,
  onChange,
  pending,
  onPending,
}: {
  rows: DraftSubtask[];
  onChange: (rows: DraftSubtask[]) => void;
  /** Text typed but not added yet; the editor saves it too. */
  pending: string | null;
  onPending: (text: string | null) => void;
}) {
  const { colors, shape } = useTheme();
  const input = useRef<TextInputInstance>(null);
  /** Row being dragged (-1 none), its finger offset, and where it would land. */
  const from = useSharedValue(-1);
  const drag = useSharedValue(0);
  const to = useSharedValue(-1);
  const order = rows.map((r) => r.key).join("|");
  useEffect(() => {
    // The rows are in their new places now: drop the drag offsets.
    from.set(-1);
    to.set(-1);
    drag.set(0);
  }, [order, from, to, drag]);

  const move = (a: number, b: number) => {
    if (b < 0 || b >= rows.length || a === b) return;
    void Haptics.selectionAsync();
    onChange(moved(rows, a, b));
  };
  const add = () => {
    const t = (pending ?? "").trim();
    if (t.length < TITLE_MIN) {
      if (t.length === 0) onPending(null);
      return;
    }
    onChange([...rows, newSubtask(t)]);
    onPending("");
  };

  return (
    <View>
      {rows.map((s, i) => (
        <Row
          key={s.key}
          sub={s}
          index={i}
          count={rows.length}
          from={from}
          to={to}
          drag={drag}
          onToggle={() => onChange(rows.map((r) => (r.key === s.key ? { ...r, done: !r.done } : r)))}
          onDelete={() => onChange(rows.filter((r) => r.key !== s.key))}
          onMove={move}
        />
      ))}
      {pending !== null ? (
        <View style={{ minHeight: ROW, flexDirection: "row", alignItems: "center", gap: 8, paddingLeft: 12, borderTopWidth: 1, borderTopColor: colors.border }}>
          <Feather name="circle" size={20} color={colors.textMuted} />
          <TextInput
            ref={input}
            autoFocus
            value={pending}
            onChangeText={onPending}
            onSubmitEditing={add}
            submitBehavior="submit"
            returnKeyType="next"
            maxLength={TITLE_MAX}
            placeholder="Subtask"
            accessibilityLabel="New subtask"
            placeholderTextColor={colors.textMuted}
            style={{ flex: 1, minHeight: 48, paddingLeft: 8, fontSize: 15, color: colors.text, fontFamily: shape.bodyFont }}
          />
        </View>
      ) : null}
      <Pressable
        accessibilityRole="button"
        onPress={() => (pending === null ? onPending("") : add())}
        style={{ minHeight: 48, flexDirection: "row", alignItems: "center", gap: 8 }}
      >
        <Feather name="plus" size={18} color={colors.accentText} />
        <AppText size={14} tone="accent" bold>
          Add subtask
        </AppText>
      </Pressable>
    </View>
  );
}

function Row({
  sub,
  index,
  count,
  from,
  to,
  drag,
  onToggle,
  onDelete,
  onMove,
}: {
  sub: DraftSubtask;
  index: number;
  count: number;
  from: SharedValue<number>;
  to: SharedValue<number>;
  drag: SharedValue<number>;
  onToggle: () => void;
  onDelete: () => void;
  onMove: (from: number, to: number) => void;
}) {
  const { colors } = useTheme();
  const reduce = useReducedMotion();
  const [lifted, setLifted] = useState(false);

  const start = () => {
    setLifted(true);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };
  const makePan = () =>
    Gesture.Pan()
      .minDistance(4)
      .onStart(() => {
        from.set(index);
        to.set(index);
        drag.set(0);
        runOnJS(start)();
      })
      .onUpdate((e) => {
        drag.set(Math.max(-index * ROW, Math.min((count - 1 - index) * ROW, e.translationY)));
        to.set(index + Math.round(drag.get() / ROW));
      })
      .onFinalize(() => {
        runOnJS(setLifted)(false);
        if (from.get() !== index) return;
        const target = to.get();
        if (target === index) {
          drag.set(withTiming(0, { duration: 120 }));
          from.set(-1);
        } else {
          drag.set((target - index) * ROW);
          runOnJS(onMove)(index, target);
        }
      });

  const style = useAnimatedStyle(() => {
    const f = from.get();
    if (f === index) return { transform: [{ translateY: drag.get() }], zIndex: 2 };
    const t = to.get();
    const shift = f < 0 ? 0 : index > f && index <= t ? -ROW : index < f && index >= t ? ROW : 0;
    // No slide back once the drop lands: the rows have already moved.
    return { transform: [{ translateY: f < 0 || reduce ? shift : withTiming(shift, { duration: 150 }) }], zIndex: 1 };
  });

  return (
    <Animated.View style={style}>
      <ReanimatedSwipeable
        friction={2}
        rightThreshold={40}
        overshootRight={false}
        renderRightActions={() => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Delete ${sub.title}`}
            onPress={onDelete}
            style={{ width: 84, alignItems: "center", justifyContent: "center", backgroundColor: colors.danger }}
          >
            <AppText bold size={14} style={{ color: "#FFFFFF" }}>
              Delete
            </AppText>
          </Pressable>
        )}
      >
        <View
          style={{
            height: ROW,
            flexDirection: "row",
            alignItems: "center",
            gap: 4,
            backgroundColor: lifted ? colors.tone : colors.sheet,
            borderTopWidth: 1,
            borderTopColor: colors.border,
          }}
        >
          <DoneCheck done={sub.done} title={sub.title} onToggle={onToggle} />
          <AppText
            numberOfLines={1}
            style={[{ flex: 1 }, sub.done ? { textDecorationLine: "line-through", color: colors.textMuted } : undefined]}
          >
            {sub.title}
          </AppText>
          <GestureDetector gesture={makePan()}>
            <View
              accessible
              accessibilityRole="adjustable"
              accessibilityLabel={`Reorder ${sub.title}, ${index + 1} of ${count}`}
              accessibilityActions={[
                { name: "decrement", label: "Move down" },
                { name: "increment", label: "Move up" },
                { name: "delete", label: "Delete" },
              ]}
              onAccessibilityAction={(e) => {
                const a = e.nativeEvent.actionName;
                if (a === "delete") onDelete();
                else onMove(index, index + (a === "increment" ? -1 : 1));
              }}
              style={{ width: 48, height: ROW - 1, alignItems: "center", justifyContent: "center" }}
            >
              <MaterialIcons name="drag-indicator" size={20} color={colors.textMuted} />
            </View>
          </GestureDetector>
        </View>
      </ReanimatedSwipeable>
    </Animated.View>
  );
}
