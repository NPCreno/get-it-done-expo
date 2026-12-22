import { useCallback, useMemo, useState } from "react";
import { Alert, Platform, Pressable, RefreshControl, ScrollView, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Stack, router, useFocusEffect } from "expo-router";
import Feather from "@expo/vector-icons/Feather";
import { useQueryClient } from "@tanstack/react-query";
import { Fab, HeaderAddButton } from "@/components/AddTaskButton";
import { WakeHint } from "@/components/AuthShell";
import { TaskRow } from "@/components/TaskRow";
import { AppText, Button, EmptyState, IconButton } from "@/components/ui";
import { BigTitle, HeaderOverlay, useHeaderScroll } from "@/components/BigHeader";
import { errorMessage, friendlyLoadError } from "@/lib/api/errors";
import type { ProjectOverviewRow } from "@/lib/api/projects";
import type { ProjectTask, RepeatInfo, Task } from "@/lib/api/tasks";
import { REPEAT_PREVIEW, projectRepeatInfo, repeatCounts, sortSeries } from "@/lib/repeating";
import { confirmRepeatDelete } from "@/components/RepeatDelete";
import { useSlowFlag } from "@/hooks/useSlowFlag";
import {
  useBoardTasks,
  useDeleteRecurring,
  useDeleteTask,
  useProjectsOverview,
  useToggleTask,
  useUserId,
} from "@/lib/queries";
import { useTheme } from "@/theme/ThemeProvider";

const BOARD_KEY = "gid.board";
const STATUS_LABEL = { active: "In progress", finished: "Finished", archived: "Archived" } as const;

/** Projects: one board at a time, picker under the title. */
export default function ProjectsScreen() {
  const { colors, shape } = useTheme();
  const android = Platform.OS === "android";
  const header = useHeaderScroll();
  const client = useQueryClient();
  const uid = useUserId();
  const ov = useProjectsOverview();
  const toggle = useToggleTask();
  const remove = useDeleteTask();
  const [chosen, setChosen] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [showDone, setShowDone] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [repeatOpen, setRepeatOpen] = useState(true);
  const [repeatAll, setRepeatAll] = useState(false);
  const removeSeries = useDeleteRecurring();
  const slow = useSlowFlag(ov.isPending);

  // Re-read on focus: the New project sheet stores the new board here.
  useFocusEffect(
    useCallback(() => {
      void AsyncStorage.getItem(BOARD_KEY).then((v) => v && setChosen(v));
    }, []),
  );

  const all = useMemo<ProjectOverviewRow[]>(
    () => [...(ov.data?.projects ?? []), ...(ov.data?.shared ?? [])],
    [ov.data],
  );
  const active = all.filter((p) => p.status === "active");
  const board = all.find((p) => p.project_id === chosen) ?? active[0] ?? all[0];
  const tasks = useBoardTasks(board?.project_id);

  const pick = (id: string) => {
    setChosen(id);
    setPickerOpen(false);
    setShowDone(false);
    void AsyncStorage.setItem(BOARD_KEY, id);
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        client.invalidateQueries({ queryKey: ["projects", uid] }),
        client.invalidateQueries({ queryKey: ["tasks", uid, "project"] }),
      ]);
    } finally {
      setRefreshing(false);
    }
  }, [client, uid]);

  const all_ = (tasks.data ?? []) as (ProjectTask & { repeat?: RepeatInfo | null })[];
  // Repeating tasks get their own section above Up next (web design B).
  const series = sortSeries(
    all_
      .filter((t): t is ProjectTask & { repeat: RepeatInfo } => !!t.repeat)
      .map((t) => ({ task: t, status: t.status, title: t.title, sortKey: t.repeat.occurrence_date, info: projectRepeatInfo(t) })),
  );
  const rows = all_.filter((t) => !t.repeat) as unknown as Task[];
  const open = rows.filter((t) => t.status !== "Complete");
  const done = rows.filter((t) => t.status === "Complete");
  const index = board ? active.findIndex((p) => p.project_id === board.project_id) : -1;

  const title = board?.title || (ov.isPending ? "Projects" : "Projects");

  const newProjectButton = (
    <IconButton name="folder-plus" label="New project" onPress={() => router.push("/new-project")} />
  );

  const renderRow = (t: Task) => (
    <TaskRow
      key={t.task_id}
      task={t}
      onToggle={(d) => toggle.mutate({ task: t, done: d })}
      onDelete={() =>
        remove.mutate(t, { onError: (e) => Alert.alert("Couldn't delete", errorMessage(e)) })
      }
    />
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <Stack.Screen
        options={{
          title,
          ...(Platform.OS === "ios"
            ? { headerRight: () => <HeaderAddButton projectId={board?.project_id} /> }
            : {}),
        }}
      />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        onScroll={android ? header.onScroll : undefined}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingBottom: 120 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accentText} />
        }
      >
        {android ? (
          <BigTitle
            title={board ? board.title || "Untitled" : "Projects"}
            date={board ? "Projects" : undefined}
            right={newProjectButton}
          />
        ) : null}
        {ov.isPending ? (
          <View style={{ padding: 16, gap: 8 }}>
            <AppText tone="muted">Loading projects…</AppText>
            <WakeHint show={slow} />
          </View>
        ) : ov.error ? (
          <View style={{ padding: 16, gap: 12 }}>
            <AppText tone="danger">{friendlyLoadError(ov.error)}</AppText>
            <Button label="Try again" kind="secondary" onPress={() => void ov.refetch()} />
          </View>
        ) : !board ? (
          <EmptyState
            title="Group your tasks"
            body="Make a project for home, work or anything with a few steps."
            action="New project"
            onAction={() => router.push("/new-project")}
          />
        ) : (
          <>
            <View style={{ paddingHorizontal: 16, gap: 8 }}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: pickerOpen }}
                accessibilityLabel={`Board: ${board.title || "Untitled"}. Change board`}
                onPress={() => setPickerOpen((v) => !v)}
                style={{
                  alignSelf: "flex-start",
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  paddingHorizontal: 14,
                  minHeight: 32,
                  marginVertical: 8,
                  borderRadius: 16,
                  backgroundColor: colors.soft,
                }}
              >
                <AppText size={13} tone="accent" bold>
                  {STATUS_LABEL[board.status]}
                  {index >= 0 && active.length > 1 ? ` · board ${index + 1} of ${active.length}` : ""}
                </AppText>
                <AppText size={13} tone="accent">
                  {pickerOpen ? "▴" : "▾"}
                </AppText>
              </Pressable>

              {pickerOpen ? (
                <View
                  style={{
                    backgroundColor: colors.raised,
                    borderRadius: shape.cardRadius,
                    borderWidth: 1,
                    borderColor: colors.border,
                    overflow: "hidden",
                  }}
                >
                  {all.map((p, i) => {
                    const on = p.project_id === board.project_id;
                    return (
                      <Pressable
                        key={p.project_id}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: on }}
                        onPress={() => pick(p.project_id)}
                        android_ripple={{ color: colors.tone }}
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 12,
                          paddingHorizontal: 16,
                          minHeight: 56,
                          borderTopWidth: i === 0 ? 0 : 1,
                          borderTopColor: colors.border,
                        }}
                      >
                        <View
                          style={{
                            width: 10,
                            height: 10,
                            borderRadius: 5,
                            backgroundColor: p.color && /^#[0-9a-f]{3,8}$/i.test(p.color) ? p.color : colors.accent,
                          }}
                        />
                        <View style={{ flex: 1 }}>
                          <AppText bold={on} numberOfLines={1}>
                            {p.title || "Untitled"}
                          </AppText>
                          <AppText size={12} tone="muted">
                            {STATUS_LABEL[p.status]} · {p.done}/{p.total} done
                            {p.owner_username ? ` · ${p.owner_username}` : ""}
                          </AppText>
                        </View>
                        {on ? <Feather name="check" size={18} color={colors.accentText} /> : null}
                      </Pressable>
                    );
                  })}
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      setPickerOpen(false);
                      router.push("/new-project");
                    }}
                    android_ripple={{ color: colors.tone }}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 12,
                      paddingHorizontal: 16,
                      minHeight: 56,
                      borderTopWidth: 1,
                      borderTopColor: colors.border,
                    }}
                  >
                    <Feather name="plus" size={18} color={colors.accentText} />
                    <AppText tone="accent" bold>
                      New project
                    </AppText>
                  </Pressable>
                </View>
              ) : null}

              <View style={{ gap: 6, paddingTop: 4 }}>
                <AppText size={13} tone="muted">
                  {board.done} of {board.total} done
                </AppText>
                <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.empty, overflow: "hidden" }}>
                  <View
                    style={{
                      height: 6,
                      width: `${board.total ? Math.round((board.done / board.total) * 100) : 0}%`,
                      backgroundColor: colors.accent,
                    }}
                  />
                </View>
              </View>
            </View>

            {board.status !== "archived" || series.length > 0 ? (
              <View style={{ paddingTop: 12 }}>
                <View style={{ flexDirection: "row", alignItems: "center", paddingLeft: 16, paddingRight: 4, minHeight: 48, gap: 8 }}>
                  <AppText size={13} tone="muted" bold accessibilityRole="header" style={{ letterSpacing: 0.8 }}>
                    REPEATING
                  </AppText>
                  <AppText size={13} tone="muted" numberOfLines={1} style={{ flex: 1 }}>
                    {repeatCounts(series)}
                  </AppText>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => router.push({ pathname: "/new-task", params: { projectId: board.project_id, repeat: "1" } })}
                    style={{ minHeight: 48, flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8 }}
                  >
                    <Feather name="plus" size={16} color={colors.accentText} />
                    <AppText size={14} tone="accent" bold>
                      New repeating
                    </AppText>
                  </Pressable>
                  {series.length > 0 ? (
                    <IconButton
                      name={repeatOpen ? "chevron-down" : "chevron-right"}
                      label={repeatOpen ? "Hide repeating tasks" : "Show repeating tasks"}
                      onPress={() => setRepeatOpen((v) => !v)}
                      color={colors.textMuted}
                    />
                  ) : null}
                </View>
                {repeatOpen && series.length > 0 ? (
                  <View>
                    {(repeatAll ? series : series.slice(0, REPEAT_PREVIEW)).map((r) => (
                      <TaskRow
                        key={r.task.task_id}
                        task={r.task as unknown as Task}
                        repeat={r.info}
                        onToggle={(d) => toggle.mutate({ task: r.task as unknown as Task, done: d })}
                        onDelete={() =>
                          confirmRepeatDelete(r.task.title, r.info.dueToday, {
                            one: () =>
                              remove.mutate(r.task as unknown as Task, {
                                onError: (e) => Alert.alert("Couldn't delete", errorMessage(e)),
                              }),
                            all: () =>
                              removeSeries.mutate(r.info.templateId, {
                                onError: (e) => Alert.alert("Couldn't delete", errorMessage(e)),
                              }),
                          })
                        }
                      />
                    ))}
                    {series.length > REPEAT_PREVIEW ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityState={{ expanded: repeatAll }}
                        onPress={() => setRepeatAll((v) => !v)}
                        style={{ minHeight: 48, justifyContent: "center", paddingHorizontal: 16 }}
                      >
                        <AppText size={14} tone="accent" bold>
                          {repeatAll ? "Show fewer" : `Show ${series.length - REPEAT_PREVIEW} more repeating`}
                        </AppText>
                      </Pressable>
                    ) : null}
                  </View>
                ) : null}
              </View>
            ) : null}

            <AppText
              size={13}
              tone="muted"
              bold
              accessibilityRole="header"
              style={{ paddingHorizontal: 16, paddingTop: 20, paddingBottom: 8 }}
            >
              Up next · {open.length}
            </AppText>
            {tasks.isPending ? (
              <AppText tone="muted" style={{ paddingHorizontal: 16 }}>
                Loading board…
              </AppText>
            ) : tasks.error ? (
              <Pressable onPress={() => void tasks.refetch()} style={{ paddingHorizontal: 16 }}>
                <AppText tone="danger">Couldn&apos;t load this board. Tap to retry.</AppText>
              </Pressable>
            ) : open.length === 0 ? (
              <AppText tone="muted" style={{ paddingHorizontal: 16 }}>
                Nothing open on this board.
              </AppText>
            ) : (
              open.map(renderRow)
            )}

            {done.length > 0 ? (
              <>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded: showDone }}
                  onPress={() => setShowDone((v) => !v)}
                  style={{ paddingHorizontal: 16, paddingTop: 20, paddingBottom: 8 }}
                >
                  <AppText size={13} tone="accent" bold>
                    {showDone ? "Hide done" : `Show done (${done.length})`}
                  </AppText>
                </Pressable>
                {showDone ? done.map(renderRow) : null}
              </>
            ) : null}
          </>
        )}
      </ScrollView>
      {android ? (
        <HeaderOverlay
          title={board ? board.title || "Untitled" : "Projects"}
          collapsed={header.collapsed}
          right={newProjectButton}
        />
      ) : null}
      {board ? <Fab projectId={board.project_id} extended={header.extended} /> : null}
    </View>
  );
}
