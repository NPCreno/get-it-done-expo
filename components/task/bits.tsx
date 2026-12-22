import type { ReactNode } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import Feather from "@expo/vector-icons/Feather";
import { AppText, type IconName } from "@/components/ui";
import type { TaskPriority } from "@/lib/api/tasks";
import { useTheme } from "@/theme/ThemeProvider";

/** Dot colours, always shown next to the word. */
export const PRIORITY_DOT: Record<TaskPriority, string> = { Low: "#5B9DF0", Medium: "#FEAD03", High: "#E5484D" };

export function Dot({ color }: { color: string }) {
  return <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: color }} />;
}

/** Quick sheet chip: 36 dp in a 48 dp target, icon + label. Set = soft fill with its value. */
export function ValueChip({
  icon,
  name,
  value,
  set,
  onPress,
}: {
  icon: IconName;
  /** "When": read before the value. */
  name: string;
  value: string;
  set: boolean;
  onPress: () => void;
}) {
  const { colors, shape } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={value === name ? name : `${name}, ${value}`}
      onPress={onPress}
      style={{ height: 48, justifyContent: "center", maxWidth: "100%" }}
    >
      <View
        style={{
          height: 36,
          paddingHorizontal: 14,
          borderRadius: 18,
          borderWidth: 1,
          borderColor: set ? colors.soft : colors.border,
          backgroundColor: set ? colors.soft : "transparent",
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
        }}
      >
        <Feather name={icon} size={15} color={set ? colors.accentText : colors.textMuted} />
        <Text numberOfLines={1} style={{ flexShrink: 1, fontSize: 13, color: colors.text, fontFamily: shape.bodyBoldFont }}>
          {value}
        </Text>
      </View>
    </Pressable>
  );
}

/** Pill for one of a few choices; selected is the accent. */
export function Pill({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const { colors, shape } = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={{ height: 48, justifyContent: "center" }}
    >
      <View
        style={{
          height: 36,
          paddingHorizontal: 14,
          borderRadius: 18,
          borderWidth: 1,
          borderColor: selected ? colors.accent : colors.border,
          backgroundColor: selected ? colors.accent : "transparent",
          justifyContent: "center",
        }}
      >
        <Text style={{ fontSize: 13, color: selected ? colors.onAccent : colors.text, fontFamily: shape.bodyBoldFont }}>
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

export function PillRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 8 }}>
      {children}
    </View>
  );
}

/** "REPEAT", "SUBTASKS · 1/3". */
export function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <AppText size={12} tone="muted" bold accessibilityRole="header" style={{ letterSpacing: 0.8, paddingTop: 16, paddingBottom: 4 }}>
      {children}
    </AppText>
  );
}

/** Expanded editor row: label left, value right, 56 dp. No onPress = read only. */
export function ValueRow({
  label,
  value,
  onPress,
  last,
}: {
  label: string;
  value: string;
  onPress?: () => void;
  last?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole={onPress ? "button" : "text"}
      accessibilityLabel={`${label}, ${value}`}
      disabled={!onPress}
      onPress={onPress}
      android_ripple={onPress ? { color: colors.tone } : undefined}
      style={{
        minHeight: 56,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 16,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: colors.border,
      }}
    >
      <AppText size={15}>{label}</AppText>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 4, flexShrink: 1 }}>
        <AppText size={15} tone="muted" numberOfLines={1} style={{ flexShrink: 1 }}>
          {value}
        </AppText>
        {onPress && Platform.OS === "ios" ? <Feather name="chevron-right" size={18} color={colors.textMuted} /> : null}
      </View>
    </Pressable>
  );
}

/** Picker row: leading icon or dot, label, accent check disc when chosen. */
export function PickRow({
  lead,
  label,
  checked,
  onPress,
}: {
  lead: ReactNode;
  label: string;
  checked?: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole={checked === undefined ? "button" : "radio"}
      accessibilityState={checked === undefined ? undefined : { checked }}
      onPress={onPress}
      android_ripple={{ color: colors.tone }}
      style={{
        minHeight: 56,
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        borderTopWidth: 1,
        borderTopColor: colors.border,
      }}
    >
      <View style={{ width: 20, alignItems: "center" }}>{lead}</View>
      <AppText size={15} numberOfLines={1} style={{ flex: 1 }}>
        {label}
      </AppText>
      {checked ? (
        <View
          style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center" }}
        >
          <Feather name="check" size={14} color={colors.onAccent} />
        </View>
      ) : null}
    </Pressable>
  );
}
