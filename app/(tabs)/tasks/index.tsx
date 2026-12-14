import { useCallback, useMemo, useState } from "react";
import { Alert, Pressable, RefreshControl, SectionList, View } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { Fab } from "@/components/AddTaskButton";
import { TaskRow } from "@/components/TaskRow";
import { WakeHint } from "@/components/AuthShell";
import { AppText, Button } from "@/components/ui";
import { errorMessage } from "@/lib/api/errors";
import { useSlowFlag } from "@/hooks/useSlowFlag";
import { sectionTasks, useDeleteTask, useTaskList, useToggleTask, useUserId } from "@/lib/queries";
import { useTheme } from "@/theme/ThemeProvider";

export default function TasksScreen() {
  const { colors } = useTheme();
  const client = useQueryClient();
  const uid = useUserId();
  const list = useTaskList();
  const toggle = useToggleTask();
  const remove = useDeleteTask();
  const [refreshing, setRefreshing] = useState(false);
  const [showDone, setShowDone] = useState(false);
  const slow = useSlowFlag(list.isPending);

  const sections = useMemo(() => {
    const all = sectionTasks(list.data ?? []);
    return all.map((s) => (s.key === "done" && !showDone ? { ...s, data: [] , count: s.data.length } : { ...s, count: s.data.length }));
  }, [list.data, showDone]);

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
      <View style={{ flex: 1, backgroundColor: colors.surface, padding: 24, paddingTop: 160, gap: 12 }}>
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
        ListHeaderComponent={
          <AppText tone="muted" bold style={{ paddingHorizontal: 16, paddingTop: 4, paddingBottom: 8 }}>
            {open === 0 ? "All clear" : `${open} open`}
          </AppText>
        }
        ListEmptyComponent={
          <AppText tone="muted" style={{ padding: 16 }}>
            No tasks for the next two weeks. Add one with +.
          </AppText>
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
        renderItem={({ item }) => (
          <TaskRow
            task={item}
            onToggle={(done) => toggle.mutate({ task: item, done })}
            onDelete={() =>
              remove.mutate(item, {
                onError: (e) => Alert.alert("Couldn't delete", errorMessage(e)),
              })
            }
          />
        )}
      />
      <Fab />
    </View>
  );
}
