import type { ReactNode } from "react";
import Feather from "@expo/vector-icons/Feather";
import { Platform, Pressable, View } from "react-native";
import { router } from "expo-router";
import { AppText, Button, Heading, IconButton } from "@/components/ui";
import { useTheme } from "@/theme/ThemeProvider";

const android = Platform.OS === "android";

/**
 * Sheet title row. Android (design B): title Lato 900 22 with a round close X
 * (36 disc in a 48 target) on the right; the primary action is a full-width
 * button at the bottom (SheetPrimary). iOS keeps text Cancel / title / action.
 */
export function SheetHeader({
  title,
  action,
  onAction,
  actionDisabled,
}: {
  title: string;
  action?: string;
  onAction?: () => void;
  actionDisabled?: boolean;
}) {
  if (android) {
    return (
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginRight: -6 }}>
        <Heading size={22} accessibilityRole="header">
          {title}
        </Heading>
        <IconButton name="x" label="Close" onPress={() => router.back()} disc={36} size={18} />
      </View>
    );
  }
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 44 }}>
      <Pressable accessibilityRole="button" hitSlop={12} onPress={() => router.back()}>
        <AppText tone="accent">Cancel</AppText>
      </Pressable>
      <AppText bold accessibilityRole="header">
        {title}
      </AppText>
      {action && onAction ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: !!actionDisabled }}
          disabled={actionDisabled}
          hitSlop={12}
          onPress={onAction}
        >
          <AppText bold tone="accent" style={{ opacity: actionDisabled ? 0.4 : 1 }}>
            {action}
          </AppText>
        </Pressable>
      ) : (
        <View style={{ width: 48 }} />
      )}
    </View>
  );
}

/** Android only: full-width 52 dp primary at the bottom of a sheet. */
export function SheetPrimary({
  label,
  onPress,
  loading,
  disabled,
}: {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
}) {
  if (!android) return null;
  return (
    <View style={{ marginTop: 8 }}>
      <Button label={label} size="lg" full onPress={onPress} loading={loading} disabled={disabled} />
    </View>
  );
}

/** Row with leading icon, label and value; 56 dp, divider on top. No chevron on Android. */
export function SheetRow({
  icon,
  label,
  value,
  onPress,
  expanded,
}: {
  icon?: ReactNode;
  label: string;
  value: string;
  onPress: () => void;
  expanded?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={expanded === undefined ? undefined : { expanded }}
      onPress={onPress}
      android_ripple={{ color: colors.tone }}
      style={{
        minHeight: 56,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        borderTopWidth: 1,
        borderTopColor: colors.border,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        {icon ?? <Feather name="folder" size={20} color={colors.textMuted} />}
        <AppText size={15}>{label}</AppText>
      </View>
      <AppText tone="muted">
        {value}
        {android ? "" : " ›"}
      </AppText>
    </Pressable>
  );
}
