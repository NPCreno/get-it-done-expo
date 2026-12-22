import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Alert, Keyboard, Pressable, ScrollView, Text, TextInput, View, type TextInputInstance } from "react-native";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming } from "react-native-reanimated";
import { BottomSheet, type SheetHandle } from "@/components/BottomSheet";
import { confirmRepeatDelete } from "@/components/RepeatDelete";
import { AppText, Button, IconButton } from "@/components/ui";
import { Pill, PillRow, SectionLabel, ValueChip, ValueRow } from "@/components/task/bits";
import {
  DayCircles,
  PriorityPicker,
  ProjectPicker,
  RepeatPicker,
  repeatPatch,
  WhenPicker,
  type PickerName,
  type ProjectChoice,
} from "@/components/task/pickers";
import { newSubtask, SubtaskList } from "@/components/task/SubtaskList";
import { errorMessage } from "@/lib/api/errors";
import type { Task } from "@/lib/api/tasks";
import { useJustAdded } from "@/lib/justAdded";
import {
  SubtasksNotSaved,
  useCreateTask,
  useDeleteRecurring,
  useDeleteTask,
  useMyProjects,
  useProjectsOverview,
  useSaveTask,
} from "@/lib/queries";
import {
  endsLabel,
  isDirty,
  newDraft,
  NOTE_MAX,
  REPEAT_LABEL,
  REPEATS,
  repeatError,
  repeatSummary,
  TITLE_MAX,
  TITLE_MIN,
  titleError,
  toNewTask,
  whenLabel,
  type Repeat,
  type TaskDraft,
} from "@/lib/taskDraft";
import { useTheme } from "@/theme/ThemeProvider";

/** The saved task being edited. `templateId` marks one copy of a repeating task. */
export type Editing = { task: Task; draft: TaskDraft; templateId?: string; repeatLabel?: string };

/**
 * Task editor, design E1 "Quick + expand": a small sheet over the keyboard to
 * add a task, which grows into the full editor. Saved tasks open full height.
 */
export function TaskEditor({ editing, projectId, repeat }: { editing?: Editing; projectId?: string; repeat?: Repeat }) {
  const { colors } = useTheme();
  const reduce = useReducedMotion();
  const sheet = useRef<SheetHandle>(null);
  const nameInput = useRef<TextInputInstance>(null);
  const [base] = useState<TaskDraft>(() => editing?.draft ?? newDraft(projectId, repeat));
  const [draft, setDraft] = useState<TaskDraft>(base);
  const [pending, setPending] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(!!editing);
  const [picker, setPicker] = useState<PickerName | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [justAdded, setJustAdded] = useState<string | null>(null);
  const create = useCreateTask();
  const save = useSaveTask();
  const remove = useDeleteTask();
  const removeSeries = useDeleteRecurring();
  const projects = useMyProjects();
  const overview = useProjectsOverview();
  const busy = create.isPending || save.isPending;
  const copy = !!editing?.templateId;
  const repeating = draft.repeat !== "never";
  const patch = (p: Partial<TaskDraft>) => {
    setError(null);
    setDraft((d) => ({ ...d, ...p }));
  };

  // My projects plus shared active ones, so a task can go on any board I can add to.
  const choices = useMemo<ProjectChoice[]>(() => {
    const mine = projects.data ?? [];
    const shared = (overview.data?.shared ?? []).filter(
      (p) => p.status === "active" && !mine.some((m) => m.project_id === p.project_id),
    );
    return [...mine, ...shared];
  }, [projects.data, overview.data]);
  const projectName = draft.projectId
    ? choices.find((p) => p.project_id === draft.projectId)?.title || editing?.task.project_title || "Project"
    : "Inbox";

  // A project made from the picker comes back selected.
  useEffect(
    () =>
      useJustAdded.subscribe((s) => {
        if (!s.newProjectId) return;
        const id = s.newProjectId;
        s.offerProject(null);
        setDraft((d) => ({ ...d, projectId: id }));
      }),
    [],
  );

  // Keyboard up on open. After the first frame: Android ignores focus before the view is attached.
  useEffect(() => {
    if (editing) return;
    const t = setTimeout(() => nameInput.current?.focus(), 80);
    return () => clearTimeout(t);
  }, [editing]);

  const shake = useSharedValue(0);
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.get() }] }));
  const reject = (message: string) => {
    setError(message);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    if (!reduce) {
      const step = (x: number) => withTiming(x, { duration: 50 });
      shake.set(withSequence(step(-8), step(8), step(-5), step(5), step(0)));
    }
  };

  /** The draft with a typed but not yet entered subtask. */
  const complete = (): TaskDraft => {
    const t = (pending ?? "").trim();
    return t.length >= TITLE_MIN ? { ...draft, subtasks: [...draft.subtasks, newSubtask(t)] } : draft;
  };

  const submit = (keepOpen = false) => {
    if (busy) return;
    const next = complete();
    const bad = titleError(next.title);
    if (bad) return reject(bad);
    const badRepeat = repeatError(next);
    if (badRepeat) return reject(badRepeat);
    setError(null);

    if (editing) {
      save.mutate(
        { taskId: editing.task.task_id, base, next },
        {
          onSuccess: () => {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            sheet.current?.close();
          },
          onError: (e) => {
            if (e instanceof SubtasksNotSaved) {
              sheet.current?.close(() => Alert.alert("Some subtasks weren’t saved", "Open the task to add them again."));
            } else setError(errorMessage(e));
          },
        },
      );
      return;
    }

    const title = next.title.trim();
    const subtasks = next.repeat === "never" ? next.subtasks : [];
    create.mutate(
      { task: toNewTask(next), subtasks },
      {
        onSuccess: (made) => {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          const added = { title, taskId: made.task_id, templateId: made.taskTemplate_id };
          const warn = () => {
            if (!made.subtasksSaved) Alert.alert("Some subtasks weren’t saved", `“${title}” was added. Open it to add them again.`);
          };
          if (keepOpen) {
            // Next task: same day, project, priority and repeat.
            setDraft((d) => ({ ...d, title: "", note: "", subtasks: [] }));
            setPending(null);
            setJustAdded(title);
            nameInput.current?.focus();
            warn();
          } else {
            sheet.current?.close(() => {
              useJustAdded.getState().show(added);
              warn();
            });
          }
        },
        onError: (e) => setError(errorMessage(e)),
      },
    );
  };

  const confirmClose = () => {
    if (busy) return false;
    if (!isDirty(complete(), base, !!editing)) return true;
    Alert.alert("Discard changes?", editing ? "Your edits to this task won’t be saved." : "This task hasn’t been added yet.", [
      { text: "Keep editing", style: "cancel" },
      { text: "Discard", style: "destructive", onPress: () => sheet.current?.close() },
    ]);
    return false;
  };
  const requestClose = () => {
    if (confirmClose()) sheet.current?.close();
  };

  const confirmDelete = () => {
    if (!editing) return;
    const failed = (e: unknown) => Alert.alert("Couldn’t delete", errorMessage(e));
    const one = () => sheet.current?.close(() => void remove.mutateAsync(editing.task).catch(failed));
    if (editing.templateId) {
      const templateId = editing.templateId;
      confirmRepeatDelete(editing.task.title, true, {
        one,
        all: () => sheet.current?.close(() => void removeSeries.mutateAsync(templateId).catch(failed)),
      });
      return;
    }
    Alert.alert("Delete task?", `“${editing.task.title}” will be removed.`, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: one },
    ]);
  };

  const openPicker = (p: PickerName) => {
    Keyboard.dismiss();
    setJustAdded(null);
    setPicker(p);
  };
  const closePicker = () => {
    setPicker(null);
    if (!expanded) nameInput.current?.focus();
  };
  const expand = () => {
    Keyboard.dismiss();
    setExpanded(true);
  };
  const more = expanded ? undefined : () => sheet.current?.expand();

  const empty = draft.title.trim().length === 0;
  const errorLine = error ? (
    <AppText size={13} tone="danger" bold accessibilityLiveRegion="assertive">
      {error}
    </AppText>
  ) : null;

  const name = (
    <Animated.View style={shakeStyle}>
      <TextInput
        ref={nameInput}
        value={draft.title}
        onChangeText={(title) => {
          setJustAdded(null);
          patch({ title });
        }}
        placeholder="What needs doing?"
        placeholderTextColor={error && empty ? colors.danger : colors.textMuted}
        accessibilityLabel="Task name"
        returnKeyType="done"
        submitBehavior={expanded ? "blurAndSubmit" : "submit"}
        onSubmitEditing={expanded ? undefined : () => submit()}
        maxLength={TITLE_MAX}
        multiline={expanded}
        selectionColor={colors.accent}
        style={{ minHeight: 48, padding: 0, fontSize: 22, fontFamily: "Lato_900Black", color: colors.text }}
      />
    </Animated.View>
  );

  const quick = (
    <View style={{ paddingHorizontal: 20 }}>
      {name}
      {errorLine}
      {justAdded ? (
        <AppText size={13} tone="muted" accessibilityLiveRegion="polite" numberOfLines={1}>
          Added “{justAdded}”. Type the next one.
        </AppText>
      ) : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 8 }}>
        <ValueChip icon="calendar" name="When" value={whenLabel(draft)} set={!!draft.day} onPress={() => openPicker("when")} />
        <ValueChip icon="folder" name="Project" value={projectName} set={!!draft.projectId} onPress={() => openPicker("project")} />
        {repeating ? null : (
          <ValueChip
            icon="flag"
            name="Priority"
            value={draft.priority ?? "Priority"}
            set={!!draft.priority}
            onPress={() => openPicker("priority")}
          />
        )}
        <ValueChip
          icon="repeat"
          name="Repeat"
          value={repeating ? REPEAT_LABEL[draft.repeat] : "Repeat"}
          set={repeating}
          onPress={() => openPicker("repeat")}
        />
      </View>
      <View style={{ flexDirection: "row", gap: 8, paddingTop: 8 }}>
        <View style={{ flex: 1 }}>
          <Button label="More" icon="chevron-up" kind="outline" size="lg" full accessibilityLabel="More options" onPress={() => sheet.current?.expand()} />
        </View>
        <View style={{ flex: 2 }}>
          <AddButton dim={empty} busy={busy} onPress={() => submit()} onLongPress={() => submit(true)} />
        </View>
      </View>
    </View>
  );

  const doneCount = draft.subtasks.filter((s) => s.done).length;
  const full = (
    <>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 16 }}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets={false}
      >
        {name}
        {errorLine}
        <TextInput
          value={draft.note}
          onChangeText={(note) => patch({ note })}
          placeholder="Add a note"
          placeholderTextColor={colors.textMuted}
          accessibilityLabel="Note"
          multiline
          maxLength={NOTE_MAX}
          selectionColor={colors.accent}
          style={{ minHeight: 48, paddingVertical: 12, paddingHorizontal: 0, fontSize: 15, fontFamily: "Lato_400Regular", color: colors.text }}
        />
        <ValueRow label={repeating ? "Starts" : "Due"} value={whenLabel(draft)} onPress={copy ? undefined : () => openPicker("when")} />
        <ValueRow label="Project" value={projectName} onPress={copy ? undefined : () => openPicker("project")} />
        {repeating ? null : (
          <ValueRow label="Priority" value={draft.priority ?? "Medium"} onPress={() => openPicker("priority")} last={!copy} />
        )}
        {copy ? (
          <>
            <ValueRow label="Repeat" value={editing?.repeatLabel ?? "Repeats"} last />
            <AppText size={13} tone="muted">
              You’re editing this copy only. Its day, project and repeat are set by the repeating task.
            </AppText>
          </>
        ) : null}
        {editing ? null : (
          <>
            <SectionLabel>REPEAT</SectionLabel>
            <PillRow label="Repeat">
              {REPEATS.map((r) => (
                <Pill key={r} label={REPEAT_LABEL[r]} selected={draft.repeat === r} onPress={() => patch(repeatPatch(draft, r))} />
              ))}
            </PillRow>
            {draft.repeat === "Week" ? <DayCircles days={draft.days} onChange={(days) => patch({ days })} /> : null}
            {repeating ? (
              <>
                <ValueRow label="Ends" value={endsLabel(draft)} onPress={() => openPicker("repeat")} />
                <AppText size={13} tone="muted" style={{ paddingTop: 8 }}>
                  {repeatSummary(draft)}
                </AppText>
              </>
            ) : null}
          </>
        )}
        {repeating ? (
          draft.subtasks.length > 0 || pending ? (
            <AppText size={13} tone="muted" style={{ paddingTop: 16 }}>
              Subtasks go on single tasks. Add them to a day’s copy after saving; the ones typed here won’t be saved.
            </AppText>
          ) : null
        ) : (
          <>
            <SectionLabel>{draft.subtasks.length > 0 ? `SUBTASKS · ${doneCount}/${draft.subtasks.length}` : "SUBTASKS"}</SectionLabel>
            <SubtaskList rows={draft.subtasks} onChange={(subtasks) => patch({ subtasks })} pending={pending} onPending={setPending} />
          </>
        )}
      </ScrollView>
      <View style={{ paddingHorizontal: 20, paddingTop: 8 }}>
        {editing ? (
          <Button label="Save" size="lg" full loading={busy} onPress={() => submit()} />
        ) : (
          <AddButton dim={empty} busy={busy} onPress={() => submit()} onLongPress={() => submit(true)} />
        )}
      </View>
    </>
  );

  const pickerProps = { draft, onChange: patch, onClosed: closePicker, onMore: more };
  return (
    <View style={{ flex: 1 }}>
      <View
        style={{ flex: 1 }}
        accessibilityElementsHidden={!!picker}
        importantForAccessibility={picker ? "no-hide-descendants" : "auto"}
      >
        <BottomSheet
          ref={sheet}
          label={editing ? "Edit task" : "New task"}
          onClosed={() => router.back()}
          confirmClose={confirmClose}
          expanded={expanded}
          onExpand={expand}
          header={
            expanded ? (
              <View style={{ flexDirection: "row", alignItems: "center", paddingLeft: 20, paddingRight: 8 }}>
                <AppText size={13} tone="muted" bold numberOfLines={1} accessibilityRole="header" style={{ flex: 1 }}>
                  {editing ? `${projectName} · edit` : repeating ? "New repeating task" : "New task"}
                </AppText>
                {editing && editing.task.can_delete !== false ? (
                  <IconButton name="trash-2" label="Delete task" onPress={confirmDelete} size={20} />
                ) : null}
                <IconButton name="x" label="Close" onPress={requestClose} />
              </View>
            ) : undefined
          }
        >
          {expanded ? full : quick}
        </BottomSheet>
      </View>
      {picker === "when" ? <WhenPicker {...pickerProps} /> : null}
      {picker === "priority" ? <PriorityPicker {...pickerProps} /> : null}
      {picker === "repeat" ? <RepeatPicker {...pickerProps} /> : null}
      {picker === "project" ? (
        <ProjectPicker
          {...pickerProps}
          choices={choices}
          loading={projects.isPending}
          // The API can move a saved task between projects, but not back to the Inbox.
          allowInbox={!editing || !base.projectId}
          onNewProject={() => router.push({ pathname: "/new-project", params: { pick: "1" } })}
        />
      ) : null}
    </View>
  );
}

/** Looks off until there is a name, but still answers a tap (it says what is missing). */
function AddButton({ dim, busy, onPress, onLongPress }: { dim: boolean; busy: boolean; onPress: () => void; onLongPress: () => void }) {
  const { colors, shape } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: dim, busy }}
      accessibilityHint="Long press to add and keep this open"
      onPress={onPress}
      onLongPress={onLongPress}
      android_ripple={{ color: colors.tone }}
      style={{
        height: 52,
        borderRadius: Math.min(shape.controlRadius, 26),
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: dim ? colors.tone : colors.accent,
      }}
    >
      {busy ? (
        <ActivityIndicator color={colors.onAccent} />
      ) : (
        <Text style={{ fontSize: 16, fontFamily: "Lato_900Black", color: dim ? colors.textMuted : colors.onAccent }}>Add task</Text>
      )}
    </Pressable>
  );
}
