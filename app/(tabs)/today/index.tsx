import { useCallback, useEffect, useRef, useState } from "react";
import { Platform, Pressable, RefreshControl, ScrollView, View, useWindowDimensions, type LayoutRectangle } from "react-native";
import { Stack, router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { Fab, HeaderAddButton } from "@/components/AddTaskButton";
import { AppText, Button } from "@/components/ui";
import { EditableWidget } from "@/components/today/EditableWidget";
import { DayCarousel } from "@/components/today/DayCarousel";
import { useWidgetLayout, type WidgetId } from "@/components/today/registry";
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
import { monthShort, monthYear, sameDay, startOfDay, weekdayShort } from "@/lib/dates";
import { useFocus } from "@/lib/focus";
import { useDayTasks, useUserId } from "@/lib/queries";
import { useTheme } from "@/theme/ThemeProvider";

const PAD = 16;
const GAP = 12;

export default function TodayScreen() {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const client = useQueryClient();
  const uid = useUserId();
  const [selected, setSelected] = useState(() => startOfDay(new Date()));
  const [refreshing, setRefreshing] = useState(false);
  const layout = useWidgetLayout();
  const { editing } = layout;
  // A running timer moves the Focus widget first (and shows it even if removed).
  const focusLive = useFocus((f) => f.state.phase === "running" || f.state.phase === "paused");
  const slots =
    focusLive && !editing
      ? [
          { id: "focus" as const, size: "small" as const },
          ...layout.slots.filter((x) => x.id !== "focus"),
        ]
      : layout.slots;
  const rects = useRef<(LayoutRectangle | undefined)[]>([]);
  rects.current.length = slots.length;

  useEffect(() => {
    void useWidgetLayout.getState().load();
  }, []);

  const today = startOfDay(new Date());
  const isToday = sameDay(selected, today);
  const dayLabel = `${weekdayShort(selected)} ${selected.getDate()} ${monthShort(selected)}`;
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

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
    <Stack.Screen
      options={
        editing
          ? {
              headerLeft: () => (
                <HeaderText label="Add widget" onPress={() => router.push("/add-widget")} />
              ),
              headerRight: () => <HeaderText label="Done" bold onPress={() => layout.setEditing(false)} />,
            }
          : Platform.OS === "ios"
            ? {
                headerLeft: () => <HeaderText label="Edit" onPress={() => layout.setEditing(true)} />,
                headerRight: () => <HeaderAddButton />,
              }
            : {
                headerLeft: undefined,
                headerRight: () => <HeaderText label="Edit" onPress={() => layout.setEditing(true)} />,
              }
      }
    />
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      keyboardDismissMode="interactive"
      style={{ backgroundColor: colors.surface }}
      contentContainerStyle={{ paddingBottom: 120, gap: 14 }}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accentText} />
      }
    >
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
            hitSlop={8}
            style={{ backgroundColor: colors.accentSubtle, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 }}
          >
            <AppText size={13} tone="accent" bold>
              Back to today
            </AppText>
          </Pressable>
        ) : null}
      </View>

      <DayCarousel selected={selected} onSelect={setSelected} />

      {editing ? (
        <AppText size={12} tone="muted" style={{ paddingHorizontal: PAD }}>
          Hold and drag to reorder. The week strip stays on top.
        </AppText>
      ) : null}

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: GAP, paddingHorizontal: PAD }}>
        {slots.map((slot, i) => (
          <EditableWidget
            key={slot.id}
            slot={slot}
            index={i}
            count={slots.length}
            width={slot.size === "small" ? small : "100%"}
            editing={editing}
            rects={rects}
            onMove={layout.move}
            onRemove={() => layout.remove(slot.id)}
            onSize={(size) => layout.setSize(slot.id, size)}
          >
            {render(slot.id)}
          </EditableWidget>
        ))}
      </View>

      <View style={{ paddingHorizontal: PAD, gap: 10 }}>
        {editing ? (
          <>
            <Button label="Add widget" kind="secondary" onPress={() => router.push("/add-widget")} />
            <Button label="Reset to default" kind="danger" onPress={layout.reset} />
          </>
        ) : (
          <Button label="Edit widgets" kind="secondary" onPress={() => layout.setEditing(true)} />
        )}
      </View>
    </ScrollView>
    {editing ? null : <Fab />}
    </View>
  );
}

function HeaderText({ label, onPress, bold }: { label: string; onPress: () => void; bold?: boolean }) {
  return (
    <Pressable accessibilityRole="button" hitSlop={10} onPress={onPress} style={{ paddingHorizontal: 6 }}>
      <AppText tone="accent" bold={bold} size={17}>
        {label}
      </AppText>
    </Pressable>
  );
}
