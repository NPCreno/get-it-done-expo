import { useCallback, useMemo, useState } from "react";
import { Alert, Platform, Pressable, RefreshControl, SectionList, View } from "react-native";
import { router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { Fab } from "@/components/AddTaskButton";
import { TaskRow } from "@/components/TaskRow";
import { WakeHint } from "@/components/AuthShell";
import { AppText, Button, Chip, EmptyState } from "@/components/ui";
import { BigTitle, HeaderOverlay, useHeaderScroll } from "@/components/BigHeader";
import { errorMessage } from "@/lib/api/errors";
import { useSlowFlag } from "@/hooks/useSlowFlag";
import {
  sectionTasks,
  useDeleteRecurring,
  useDeleteTask,
  useTaskList,
  useToggleTask,
  useUserId,
} from "@/lib/queries";
import { foldUserSeries, type RepeatRowInfo } from "@/lib/repeating";
import { confirmRepeatDelete } from "@/components/RepeatDelete";
import { useTheme } from "@/theme/ThemeProvider";

type Filter = "all" | "today" | "late";
const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "today", label: "Today" },
  { value: "late", label: "Overdue" },
];

export default function TasksScreen() {
  const { colors } = useTheme();
  const android = Platform.OS === "android";
  const header = useHeaderScroll();
  const [filter, setFilter] = useState<Filter>("all");
  const client = useQueryClient();
  const uid = useUserId();
  const list = useTaskList();
  const toggle = useToggleTask();
  const remove = useDeleteTask();
  const removeSeries = useDeleteRecurring();
  const [refreshing, setRefreshing] = useState(false);
  const [showDone, setShowDone] = useState(false);
  const slow = useSlowFlag(list.isPending);

  // Repeating tasks: one row each in their own section (web design B), not a copy per day.
  const folded = useMemo(() => foldUserSeries(list.data ?? []), [list.data]);
  const repeatInfo = useMemo(() => {
    const m = new Map<string, RepeatRowInfo>();
    for (const r of folded.series) m.set(r.task.task_id, r.info);
    return m;
  }, [folded]);
  const sections = useMemo(() => {
    const base = sectionTasks(folded.plain);
    const series = folded.series.filter((r) => filter !== "today" || r.info.dueToday).map((r) => r.task);
    const withRepeat = [
      ...base.filter((s) => s.key === "late" || s.key === "today"),
      ...(series.length > 0 && filter !== "late" ? [{ key: "repeating", title: "Repeating", data: series }] : []),
      ...base.filter((s) => s.key !== "late" && s.key !== "today"),
    ];
    const all = withRepeat.filter((s) =>
      filter === "all"
        ? true
        : filter === "today"
          ? s.key === "today" || s.key === "repeating"
          : s.key === "late",
    );
    return all.map((s) => (s.key === "done" && !showDone ? { ...s, data: [] , count: s.data.length } : { ...s, count: s.data.length }));
  }, [folded, showDone, filter]);
  const hasAny = (list.data ?? []).length > 0;

  const open = useMemo(
    () => sections.filter((s) => s.key !== "done").reduce((n, s) => n + s.count, 0),
    [sections],
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await client.invalidateQueries({ queryKey: ["tasks", uid] });
    } finally {
      setRefreshing(false);
    }
  }, [client, uid]);

  if (list.isPending) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.surface, padding: 24, paddingTop: android ? 120 : 160, gap: 12 }}>
        <AppText tone="muted">Loading tasks…</AppText>
        <WakeHint show={slow} />
      </View>
    );
  }

  if (list.error) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.surface, padding: 24, paddingTop: 160, gap: 12 }}>
        <AppText tone="danger">{errorMessage(list.error)}</AppText>
        <Button label="Try again" kind="secondary" onPress={() => void list.refetch()} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <SectionList
        contentInsetAdjustmentBehavior="automatic"
        sections={sections}
        keyExtractor={(t) => t.task_id}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ paddingBottom: 120 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accentText} />
        }
        onScroll={android ? header.onScroll : undefined}
        scrollEventThrottle={16}
        ListHeaderComponent={
          <View>
            {android ? <BigTitle title="Tasks" /> : null}
            <View
              accessibilityRole="tablist"
              style={{ flexDirection: "row", gap: 8, paddingHorizontal: 16 }}
            >
              {FILTERS.map((f) => (
                <Chip key={f.value} label={f.label} selected={filter === f.value} check={false} onPress={() => setFilter(f.value)} />
              ))}
            </View>
            {hasAny && sections.length > 0 ? (
              <AppText tone="muted" bold style={{ paddingHorizontal: 16, paddingTop: 4, paddingBottom: 4 }}>
                {open === 0 ? "All clear" : `${open} open`}
              </AppText>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          !hasAny ? (
            <EmptyState
              title="A clean slate"
              body="Start with one small step. You can sort it into a project later."
              action="Add your first task"
              onAction={() => router.push("/new-task")}
              link="Browse projects"
              onLink={() => router.navigate("/projects")}
            />
          ) : (
            <AppText tone="muted" style={{ padding: 16, textAlign: "center" }}>
              {filter === "late" ? "Nothing overdue." : "Nothing due today."}
            </AppText>
          )
        }
        renderSectionHeader={({ section }) =>
          section.key === "done" ? (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: showDone }}
              onPress={() => setShowDone((v) => !v)}
              style={{ paddingHorizontal: 16, paddingTop: 20, paddingBottom: 8 }}
            >
              <AppText size={13} tone="accent" bold>
                {showDone ? "Hide done" : `Show done (${section.count})`}
              </AppText>
            </Pressable>
          ) : (
            <AppText
              size={13}
              bold
              tone={section.key === "late" ? "danger" : "muted"}
              accessibilityRole="header"
              style={{ paddingHorizontal: 16, paddingTop: 20, paddingBottom: 8 }}
            >
              {section.title} · {section.count}
            </AppText>
          )
        }
        renderItem={({ item, section }) => {
          const info = section.key === "repeating" ? repeatInfo.get(item.task_id) : undefined;
          const deleteOne = () =>
            remove.mutate(item, {
              onError: (e) => Alert.alert("Couldn't delete", errorMessage(e)),
            });
          return (
            <TaskRow
              task={item}
              repeat={info}
              onToggle={(done) => toggle.mutate({ task: item, done })}
              onDelete={() =>
                info
                  ? confirmRepeatDelete(item.title, info.dueToday, {
                      one: deleteOne,
                      all: () =>
                        removeSeries.mutate(info.templateId, {
                          onError: (e) => Alert.alert("Couldn't delete", errorMessage(e)),
                        }),
                    })
                  : deleteOne()
              }
            />
          );
        }}
      />
      {android ? <HeaderOverlay title="Tasks" collapsed={header.collapsed} /> : null}
      <Fab extended={header.extended} />
    </View>
  );
}
