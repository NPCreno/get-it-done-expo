import { useRef, useState, type ReactNode } from "react";
import { Platform, Pressable, ScrollView, TextInput, View } from "react-native";
import DateTimePicker, { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import Feather from "@expo/vector-icons/Feather";
import { BottomSheet, type SheetHandle } from "@/components/BottomSheet";
import { AppText, Button, Heading, IconButton, type IconName } from "@/components/ui";
import { Dot, PickRow, Pill, PillRow, PRIORITY_DOT, SectionLabel } from "@/components/task/bits";
import { WEEKDAYS, type TaskPriority } from "@/lib/api/tasks";
import { addDays, sameDay, startOfDay } from "@/lib/dates";
import {
  endsLabel,
  longDay,
  MAX_TIMES,
  repeatError,
  REPEAT_LABEL,
  REPEATS,
  repeatSummary,
  type Repeat,
  type TaskDraft,
} from "@/lib/taskDraft";
import { useTheme } from "@/theme/ThemeProvider";

export type PickerName = "when" | "project" | "priority" | "repeat";
export type ProjectChoice = { project_id: string; title: string | null; color?: string | null };

type PickerProps = {
  draft: TaskDraft;
  onChange: (patch: Partial<TaskDraft>) => void;
  onClosed: () => void;
  /** Quick sheet only: "More options" opens the full editor. */
  onMore?: () => void;
};

const android = Platform.OS === "android";
const PRIORITIES: TaskPriority[] = ["Low", "Medium", "High"];

/** Changes that keep the draft valid when the repeat changes: a repeat has a start day and no time. */
export function repeatPatch(draft: TaskDraft, repeat: Repeat): Partial<TaskDraft> {
  if (repeat === "never") return { repeat, ends: { kind: "never" } };
  return { repeat, time: null, day: draft.day ?? startOfDay(new Date()) };
}

function PickerSheet({
  title,
  onClosed,
  onMore,
  sheet,
  children,
}: {
  title: string;
  onClosed: () => void;
  onMore?: () => void;
  sheet: React.RefObject<SheetHandle | null>;
  children: ReactNode;
}) {
  return (
    <BottomSheet
      ref={sheet}
      label={title}
      onClosed={onClosed}
      header={
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingLeft: 20, paddingRight: 8 }}>
          <Heading size={20}>{title}</Heading>
          <IconButton name="x" label="Close" onPress={() => sheet.current?.close()} />
        </View>
      }
    >
      <View style={{ paddingHorizontal: 20, flexShrink: 1 }}>
        {children}
        {onMore ? <Button label="More options" kind="text" onPress={() => sheet.current?.close(onMore)} /> : null}
      </View>
    </BottomSheet>
  );
}

const Icon = ({ name }: { name: IconName }) => {
  const { colors } = useTheme();
  return <Feather name={name} size={18} color={colors.textMuted} />;
};

/** iOS draws the system picker inside the sheet; Android opens the system dialog. */
function IosPicker({ mode, value, minimum, onPick }: { mode: "date" | "time"; value: Date; minimum?: Date; onPick: (d: Date) => void }) {
  const { colors, scheme } = useTheme();
  return (
    <DateTimePicker
      value={value}
      mode={mode}
      display={mode === "date" ? "inline" : "spinner"}
      minimumDate={minimum}
      accentColor={colors.accent}
      themeVariant={scheme}
      onChange={(_e, d) => d && onPick(d)}
    />
  );
}

function openAndroid(mode: "date" | "time", value: Date, onPick: (d: Date) => void, minimum?: Date) {
  DateTimePickerAndroid.open({
    mode,
    value,
    minimumDate: minimum,
    is24Hour: mode === "time" ? true : undefined,
    onChange: (e, d) => {
      if (e.type === "set" && d) onPick(d);
    },
  });
}

export function WhenPicker({ draft, onChange, onClosed, onMore }: PickerProps) {
  const sheet = useRef<SheetHandle>(null);
  const [ios, setIos] = useState<"date" | "time" | null>(null);
  const [today] = useState(() => startOfDay(new Date()));
  const tomorrow = addDays(today, 1);
  const dow = today.getDay();
  // Saturday; hidden on the weekend itself, when it would be Today or already gone.
  const weekend = dow === 0 || dow === 6 ? null : addDays(today, 6 - dow);
  const repeating = draft.repeat !== "never";
  const is = (d: Date | null) => !!draft.day && !!d && sameDay(draft.day, d);
  const other = !!draft.day && !is(today) && !is(tomorrow) && !is(weekend);
  const pick = (patch: Partial<TaskDraft>) => {
    onChange(patch);
    sheet.current?.close();
  };
  const setDate = (d: Date) => onChange({ day: startOfDay(d) });
  const setTime = (d: Date) => onChange({ day: draft.day ?? today, time: { h: d.getHours(), m: d.getMinutes() } });
  // An overdue task keeps its old day selectable.
  const minimum = draft.day && draft.day < today ? draft.day : today;
  const timeValue = () => {
    const d = new Date(draft.day ?? today);
    d.setHours(draft.time?.h ?? 9, draft.time?.m ?? 0, 0, 0);
    return d;
  };

  if (ios) {
    return (
      <PickerSheet key="ios" title={ios === "date" ? "Pick a date" : "Add a time"} onClosed={onClosed} sheet={sheet}>
        <IosPicker
          mode={ios}
          value={ios === "date" ? (draft.day ?? today) : timeValue()}
          minimum={ios === "date" ? minimum : undefined}
          onPick={ios === "date" ? setDate : setTime}
        />
        <Button
          label="Done"
          size="lg"
          full
          onPress={() => {
            // The spinner starts on 9:00 without reporting it.
            if (ios === "time" && !draft.time) setTime(timeValue());
            sheet.current?.close();
          }}
        />
      </PickerSheet>
    );
  }
  return (
    <PickerSheet title={repeating ? "Starts" : "When"} onClosed={onClosed} onMore={onMore} sheet={sheet}>
      <PickRow lead={<Icon name="calendar" />} label="Today" checked={is(today)} onPress={() => pick({ day: today })} />
      <PickRow lead={<Icon name="calendar" />} label="Tomorrow" checked={is(tomorrow)} onPress={() => pick({ day: tomorrow })} />
      {weekend ? (
        <PickRow lead={<Icon name="calendar" />} label="This weekend" checked={is(weekend) && !is(tomorrow)} onPress={() => pick({ day: weekend })} />
      ) : null}
      <PickRow
        lead={<Icon name="calendar" />}
        label={other && draft.day ? longDay(draft.day) : "Pick a date…"}
        checked={other}
        onPress={() =>
          android
            ? openAndroid("date", draft.day ?? today, (d) => pick({ day: startOfDay(d) }), minimum)
            : setIos("date")
        }
      />
      {repeating ? null : (
        <>
          <PickRow
            lead={<Icon name="clock" />}
            label={draft.time ? `At ${draft.time.h}:${String(draft.time.m).padStart(2, "0")}` : "Add a time…"}
            onPress={() => (android ? openAndroid("time", timeValue(), setTime) : setIos("time"))}
          />
          {draft.time ? <PickRow lead={<Icon name="x" />} label="Remove time" onPress={() => onChange({ time: null })} /> : null}
          <PickRow lead={<Icon name="slash" />} label="No date" checked={!draft.day} onPress={() => pick({ day: null, time: null })} />
        </>
      )}
    </PickerSheet>
  );
}

export function PriorityPicker({ draft, onChange, onClosed, onMore }: PickerProps) {
  const sheet = useRef<SheetHandle>(null);
  return (
    <PickerSheet title="Priority" onClosed={onClosed} onMore={onMore} sheet={sheet}>
      {PRIORITIES.map((p) => (
        <PickRow
          key={p}
          lead={<Dot color={PRIORITY_DOT[p]} />}
          label={p}
          checked={draft.priority === p}
          onPress={() => {
            onChange({ priority: p });
            sheet.current?.close();
          }}
        />
      ))}
    </PickerSheet>
  );
}

const okColor = (c?: string | null) => (c && /^#[0-9a-f]{3,8}$/i.test(c) ? c : null);

export function ProjectPicker({
  draft,
  onChange,
  onClosed,
  onMore,
  choices,
  loading,
  allowInbox,
  onNewProject,
}: PickerProps & { choices: ProjectChoice[]; loading: boolean; allowInbox: boolean; onNewProject: () => void }) {
  const { colors, shape } = useTheme();
  const sheet = useRef<SheetHandle>(null);
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const shown = q ? choices.filter((p) => (p.title ?? "").toLowerCase().includes(q)) : choices;
  const pick = (projectId?: string) => {
    onChange({ projectId });
    sheet.current?.close();
  };
  return (
    <PickerSheet title="Project" onClosed={onClosed} onMore={onMore} sheet={sheet}>
      {choices.length >= 8 ? (
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search projects"
          accessibilityLabel="Search projects"
          placeholderTextColor={colors.textMuted}
          style={{
            height: 48,
            marginBottom: 8,
            paddingHorizontal: 14,
            borderRadius: 12,
            backgroundColor: colors.tone,
            color: colors.text,
            fontSize: 15,
            fontFamily: shape.bodyFont,
          }}
        />
      ) : null}
      <ScrollView style={{ flexShrink: 1, maxHeight: 392 }} keyboardShouldPersistTaps="handled" nestedScrollEnabled>
        {allowInbox && !q ? (
          <PickRow lead={<Dot color={colors.textMuted} />} label="Inbox" checked={!draft.projectId} onPress={() => pick(undefined)} />
        ) : null}
        {shown.map((p) => (
          <PickRow
            key={p.project_id}
            lead={<Dot color={okColor(p.color) ?? colors.accent} />}
            label={p.title || "Untitled"}
            checked={draft.projectId === p.project_id}
            onPress={() => pick(p.project_id)}
          />
        ))}
        {loading || shown.length === 0 ? (
          <AppText size={13} tone="muted" style={{ paddingVertical: 12 }}>
            {loading ? "Loading projects…" : q ? "No project with that name." : "No projects yet."}
          </AppText>
        ) : null}
      </ScrollView>
      <PickRow lead={<Icon name="plus" />} label="New project" onPress={() => sheet.current?.close(onNewProject)} />
    </PickerSheet>
  );
}

/** M T W T F S S circles, each a 48 dp target. */
export function DayCircles({ days, onChange }: { days: string[]; onChange: (days: string[]) => void }) {
  const { colors } = useTheme();
  return (
    <View accessibilityLabel="Repeat on" style={{ flexDirection: "row", justifyContent: "space-between" }}>
      {WEEKDAYS.map((d) => {
        const on = days.includes(d);
        return (
          <Pressable
            key={d}
            accessibilityRole="checkbox"
            accessibilityLabel={d}
            accessibilityState={{ checked: on }}
            onPress={() => onChange(on ? days.filter((x) => x !== d) : [...days, d])}
            style={{ flex: 1, height: 48, alignItems: "center", justifyContent: "center" }}
          >
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                borderWidth: 1,
                borderColor: on ? colors.accent : colors.border,
                backgroundColor: on ? colors.accent : "transparent",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <AppText size={13} bold style={{ color: on ? colors.onAccent : colors.text }}>
                {d[0]}
              </AppText>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

export function RepeatPicker({ draft, onChange, onClosed, onMore }: PickerProps) {
  const { colors } = useTheme();
  const sheet = useRef<SheetHandle>(null);
  const [iosDate, setIosDate] = useState(false);
  const start = draft.day ?? startOfDay(new Date());
  const ends = draft.ends;
  const error = repeatError(draft);
  const box = {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  } as const;
  const pickDate = (value: Date) =>
    android
      ? openAndroid("date", value, (d) => onChange({ ends: { kind: "date", date: startOfDay(d) } }), start)
      : setIosDate((v) => !v);
  const setTimes = (n: number) => onChange({ ends: { kind: "count", times: Math.min(MAX_TIMES, Math.max(1, n)) } });

  return (
    <PickerSheet title="Repeat" onClosed={onClosed} onMore={onMore} sheet={sheet}>
      <ScrollView style={{ flexShrink: 1 }} keyboardShouldPersistTaps="handled">
        <PillRow label="Repeat">
          {REPEATS.map((r) => (
            <Pill key={r} label={REPEAT_LABEL[r]} selected={draft.repeat === r} onPress={() => onChange(repeatPatch(draft, r))} />
          ))}
        </PillRow>
        {draft.repeat === "Week" ? <DayCircles days={draft.days} onChange={(days) => onChange({ days })} /> : null}
        {draft.repeat !== "never" ? (
          <>
            <SectionLabel>ENDS</SectionLabel>
            <PillRow label="Ends">
              <Pill
                label="Never"
                selected={ends.kind === "never"}
                onPress={() => {
                  setIosDate(false);
                  onChange({ ends: { kind: "never" } });
                }}
              />
              <Pill
                label="On a date"
                selected={ends.kind === "date"}
                onPress={() => {
                  if (ends.kind !== "date") onChange({ ends: { kind: "date", date: addDays(start, 30) } });
                }}
              />
              <Pill
                label="After N times"
                selected={ends.kind === "count"}
                onPress={() => {
                  setIosDate(false);
                  if (ends.kind !== "count") setTimes(6);
                }}
              />
            </PillRow>
            {ends.kind === "date" ? (
              <>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`End date, ${endsLabel(draft)}`}
                  onPress={() => pickDate(ends.date)}
                  style={[box, { paddingHorizontal: 14, marginTop: 4 }]}
                >
                  <AppText>{longDay(ends.date)}</AppText>
                  <Icon name="calendar" />
                </Pressable>
                {iosDate ? (
                  <IosPicker mode="date" value={ends.date} minimum={start} onPick={(d) => onChange({ ends: { kind: "date", date: startOfDay(d) } })} />
                ) : null}
              </>
            ) : null}
            {ends.kind === "count" ? (
              <View style={[box, { marginTop: 4 }]}>
                <IconButton name="minus" label="Fewer times" onPress={() => setTimes(ends.times - 1)} />
                <AppText accessibilityLiveRegion="polite">
                  {ends.times} {ends.times === 1 ? "time" : "times"}
                </AppText>
                <IconButton name="plus" label="More times" onPress={() => setTimes(ends.times + 1)} />
              </View>
            ) : null}
          </>
        ) : null}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 48 }}>
          <Feather name="repeat" size={16} color={error ? colors.danger : colors.accentText} />
          <AppText size={14} tone={error ? "danger" : "default"} style={{ flex: 1 }}>
            {repeatSummary(draft)}
          </AppText>
        </View>
      </ScrollView>
      <Button label="Done" size="lg" full onPress={() => sheet.current?.close()} />
    </PickerSheet>
  );
}
