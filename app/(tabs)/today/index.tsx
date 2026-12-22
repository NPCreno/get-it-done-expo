import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  View,
  useWindowDimensions,
  type LayoutRectangle,
} from "react-native";
import { Stack, router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { Fab, HeaderAddButton } from "@/components/AddTaskButton";
import { AppText, Button, IconButton } from "@/components/ui";
import {
  BigTitle,
  HeaderOverlay,
  useHeaderScroll,
} from "@/components/BigHeader";
import { EditableWidget } from "@/components/today/EditableWidget";
import { DayCarousel } from "@/components/today/DayCarousel";
import { useWidgetLayout, type WidgetId, type WidgetSlot } from "@/components/today/registry";
import * as Haptics from "expo-haptics";
import { useSharedValue } from "react-native-reanimated";
import {
  BoardWidget,
  ByProjectWidget,
  CalendarWidget,
  DoneWidget,
  FocusWidget,
  NoteWidget,
  StreakWidget,
  TasksWidget,
  TrendWidget,
  WinsWidget,
} from "@/components/today/widgets";
import {
  monthShort,
  monthYear,
  sameDay,
  startOfDay,
  weekdayShort,
} from "@/lib/dates";
import { useFocus } from "@/lib/focus";
import { useDayTasks, useUserId } from "@/lib/queries";
import { useTheme } from "@/theme/ThemeProvider";

const PAD = 16;
const GAP = 12;

export default function TodayScreen() {
  const { colors } = useTheme();
  const android = Platform.OS === "android";
  const header = useHeaderScroll();
  const { width } = useWindowDimensions();
  const client = useQueryClient();
  const uid = useUserId();
  const [selected, setSelected] = useState(() => startOfDay(new Date()));
  const [refreshing, setRefreshing] = useState(false);
  const layout = useWidgetLayout();
  const { editing } = layout;
  // A running timer moves the Focus widget first (and shows it even if removed).
  const focusLive = useFocus(
    (f) => f.state.phase === "running" || f.state.phase === "paused",
  );
  // Drag preview (web bulletin board): the order the grid would have if the widget
  // were dropped now. Shown while dragging, saved on release, dropped on cancel.
  const [preview, setPreview] = useState<WidgetSlot[] | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const snap = useRef<{ order: WidgetSlot[]; rects: Map<string, LayoutRectangle> } | null>(null);
  const previewRef = useRef<WidgetSlot[] | null>(null);
  const [frozenEls, setFrozenEls] = useState<Map<WidgetId, ReactNode> | null>(null);
  const lastEls = useRef(new Map<WidgetId, ReactNode>());
  const slots = preview
    ? preview
    : focusLive && !editing
      ? [
          { id: "focus" as const, size: "small" as const },
          ...layout.slots.filter((x) => x.id !== "focus"),
        ]
      : layout.slots;
  const rects = useRef(new Map<string, LayoutRectangle>());

  const frozen = useSharedValue<number[][]>([]);
  const fromIndex = useSharedValue(-1);
  const target = useSharedValue(-1);

  const onDragStart = useCallback(
    (id: string) => {
      const order = useWidgetLayout.getState().slots;
      // Freeze the cell rects at the start: targets come from where cells were, so
      // the preview never feeds back into the hit test (no jitter, no ping-pong).
      const r = new Map(rects.current);
      snap.current = { order, rects: r };
      const from = order.findIndex((x) => x.id === id);
      frozen.set(
        order.map((x) => {
        const c = r.get(x.id);
        return c ? [c.x, c.y, c.width, c.height] : [0, 0, 0, 0];
        }),
      );
      fromIndex.set(from);
      target.set(from);
      setDraggingId(id);
      setFrozenEls(new Map(lastEls.current));
      previewRef.current = order;
      setPreview(order);
    },
    [frozen, fromIndex, target],
  );

  /** The UI-thread hit test found a new slot: show the order with the widget there. */
  const onDragTarget = useCallback((id: string, to: number) => {
    const s = snap.current;
    if (!s) return;
    const from = s.order.findIndex((x) => x.id === id);
    if (from < 0 || to < 0 || to >= s.order.length) return;
    const next = [...s.order];
    const [it] = next.splice(from, 1);
    next.splice(to, 0, it);
    void Haptics.selectionAsync();
    previewRef.current = next;
    setPreview(next);
  }, []);

  const onDragEnd = useCallback(
    (id: string, commit: boolean) => {
      const s = snap.current;
      const cur = previewRef.current;
      if (!s) return;
      snap.current = null;
      previewRef.current = null;
      if (commit && cur) {
        const from = s.order.findIndex((x) => x.id === id);
        const to = cur.findIndex((x) => x.id === id);
        if (from >= 0 && to >= 0 && from !== to) {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          // Save first, then drop the preview, so the grid never flashes the old order.
          useWidgetLayout.getState().move(from, to);
        }
      }
      setDraggingId(null);
      setFrozenEls(null);
      setPreview(null);
    },
    [],
  );

  useEffect(() => {
    void useWidgetLayout.getState().load();
  }, []);

  const today = startOfDay(new Date());
  const isToday = sameDay(selected, today);
  const dayLabel = `${weekdayShort(selected)} ${selected.getDate()} ${monthShort(selected)}`;
  const todayLabel = `${weekdayShort(today)} ${today.getDate()} ${monthShort(today)}`;
  const editButton = (
    <IconButton
      name="more-horizontal"
      label="Edit widgets"
      onPress={() => layout.setEditing(true)}
    />
  );
  const editActions = (
    <>
      <Button
        label="Add"
        kind="tonal"
        size="sm"
        icon="plus"
        onPress={() => router.push("/add-widget")}
      />
      <Button label="Done" size="sm" onPress={() => layout.setEditing(false)} />
    </>
  );
  const day = useDayTasks(selected, isToday);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        client.invalidateQueries({ queryKey: ["tasks", uid] }),
        client.invalidateQueries({ queryKey: ["stats", uid] }),
        client.invalidateQueries({ queryKey: ["projects", uid] }),
      ]);
    } finally {
      setRefreshing(false);
    }
  }, [client, uid]);

  const small = (width - PAD * 2 - GAP) / 2;

  const dayProps = {
    tasks: day.data,
    loading: day.isPending,
    error: day.error,
    onRetry: () => void day.refetch(),
    isToday,
    dayLabel,
  };

  // While a drag is on, reuse each widget's last element: React skips re-rendering an
  // identical element, so a reorder only moves cells instead of redrawing every widget.

  const render = (id: WidgetId) => {
    switch (id) {
      case "streak":
        return <StreakWidget />;
      case "done":
        return <DoneWidget {...dayProps} />;
      case "tasks":
        return <TasksWidget {...dayProps} />;
      case "trend":
        return <TrendWidget />;
      case "focus":
        return <FocusWidget />;
      case "byProject":
        return <ByProjectWidget />;
      case "wins":
        return <WinsWidget />;
      case "board":
        return <BoardWidget />;
      case "note":
        return <NoteWidget />;
      case "calendar":
        return <CalendarWidget onPickDay={(d) => setSelected(startOfDay(d))} />;
    }
  };

  // While a drag is on, reuse each widget's element from when it began: React skips an
  // identical element, so a reorder only moves cells instead of redrawing every widget.
  const els = frozenEls ?? new Map<WidgetId, ReactNode>(slots.map((x) => [x.id, render(x.id)]));
  useEffect(() => {
    if (!frozenEls) lastEls.current = els;
  });
  const content = (id: WidgetId) => els.get(id) ?? render(id);

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <Stack.Screen
        options={
          android
            ? {}
            : editing
              ? {
                  headerLeft: () => (
                    <HeaderText
                      label="Add widget"
                      onPress={() => router.push("/add-widget")}
                    />
                  ),
                  headerRight: () => (
                    <HeaderText
                      label="Done"
                      bold
                      onPress={() => layout.setEditing(false)}
                    />
                  ),
                }
              : Platform.OS === "ios"
                ? {
                    headerLeft: () => (
                      <HeaderText
                        label="Edit"
                        onPress={() => layout.setEditing(true)}
                      />
                    ),
                    headerRight: () => <HeaderAddButton />,
                  }
                : {
                    headerLeft: undefined,
                    headerRight: () => (
                      <HeaderText
                        label="Edit"
                        onPress={() => layout.setEditing(true)}
                      />
                    ),
                  }
        }
      />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        onScroll={android ? header.onScroll : undefined}
        scrollEventThrottle={16}
        scrollEnabled={!draggingId}
        keyboardDismissMode="interactive"
        style={{ backgroundColor: colors.surface }}
        contentContainerStyle={{ paddingBottom: 120, gap: 14 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.accentText}
            colors={[colors.accentText]}
            progressBackgroundColor={colors.raised}
          />
        }
      >
        {android ? (
          editing ? (
            <BigTitle title="Edit widgets" right={editActions} />
          ) : (
            <BigTitle title="Today" date={todayLabel} right={editButton} />
          )
        ) : null}
        {android && isToday ? null : (
          <View
            style={{
              paddingHorizontal: PAD,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              minHeight: 28,
            }}
          >
            <AppText tone="muted" bold>
              {monthYear(selected)}
            </AppText>
            {!isToday ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => setSelected(today)}
                hitSlop={10}
                style={{
                  backgroundColor: colors.soft,
                  borderRadius: 16,
                  paddingHorizontal: 14,
                  height: 32,
                  justifyContent: "center",
                }}
              >
                <AppText size={13} tone="accent" bold>
                  Back to today
                </AppText>
              </Pressable>
            ) : null}
          </View>
        )}

        <DayCarousel selected={selected} onSelect={setSelected} />

        {editing && !android ? (
          <AppText size={12} tone="muted" style={{ paddingHorizontal: PAD }}>
            Hold and drag to reorder. The week strip stays on top.
          </AppText>
        ) : null}

        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            gap: GAP,
            paddingHorizontal: PAD,
          }}
        >
          {slots.map((slot, i) => (
            <EditableWidget
              key={slot.id}
              slot={slot}
              index={i}
              count={slots.length}
              width={slot.size === "small" ? small : "100%"}
              editing={editing}
              rects={rects}
              onDragStart={onDragStart}
              onDragTarget={onDragTarget}
              onDragEnd={onDragEnd}
              frozen={frozen}
              fromIndex={fromIndex}
              target={target}
              dragging={draggingId === slot.id}
              onMove={layout.move}
              onRemove={() => layout.remove(slot.id)}
              onSize={(size) => layout.setSize(slot.id, size)}
            >
              {content(slot.id)}
            </EditableWidget>
          ))}
        </View>

        <View style={{ paddingHorizontal: PAD, gap: 10 }}>
          {editing ? (
            <>
              {android ? null : (
                <Button
                  label="Add widget"
                  kind="secondary"
                  onPress={() => router.push("/add-widget")}
                />
              )}
              <Button
                label="Reset to default"
                kind="text"
                onPress={layout.reset}
              />
            </>
          ) : android ? null : (
            <Button
              label="Edit widgets"
              kind="secondary"
              onPress={() => layout.setEditing(true)}
            />
          )}
        </View>
      </ScrollView>
      {android ? (
        <HeaderOverlay
          title={editing ? "Edit widgets" : "Today"}
          collapsed={header.collapsed}
          right={editing ? editActions : editButton}
        />
      ) : null}
      {editing ? null : <Fab extended={header.extended} />}
    </View>
  );
}

function HeaderText({
  label,
  onPress,
  bold,
}: {
  label: string;
  onPress: () => void;
  bold?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      hitSlop={10}
      onPress={onPress}
      style={{ paddingHorizontal: 6 }}
    >
      <AppText tone="accent" bold={bold} size={17}>
        {label}
      </AppText>
    </Pressable>
  );
}
