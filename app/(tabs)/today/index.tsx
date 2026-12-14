import { useCallback, useState } from "react";
import { Pressable, RefreshControl, ScrollView, View, useWindowDimensions } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { Fab } from "@/components/AddTaskButton";
import { AppText } from "@/components/ui";
import { DayCarousel } from "@/components/today/DayCarousel";
import { DEFAULT_LAYOUT, type WidgetId } from "@/components/today/registry";
import {
  BoardWidget,
  ByProjectWidget,
  DoneWidget,
  FocusWidget,
  NoteWidget,
  StreakWidget,
  TasksWidget,
  TrendWidget,
  WinsWidget,
} from "@/components/today/widgets";
import { monthShort, monthYear, sameDay, startOfDay, weekdayShort } from "@/lib/dates";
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
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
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

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: GAP, paddingHorizontal: PAD }}>
        {DEFAULT_LAYOUT.map((slot) => (
          <View key={slot.id} style={{ width: slot.size === "small" ? small : "100%" }}>
            {render(slot.id)}
          </View>
        ))}
      </View>
    </ScrollView>
    <Fab />
    </View>
  );
}
