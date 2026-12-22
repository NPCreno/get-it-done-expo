import { forwardRef, useState, type ComponentProps, type ReactNode } from "react";
import Feather from "@expo/vector-icons/Feather";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputInstance,
  type TextInputProps,
  type TextProps,
  type ViewProps,
} from "react-native";
import { useTheme } from "@/theme/ThemeProvider";

type Tone = "default" | "muted" | "accent" | "danger";

export function AppText({
  tone = "default",
  bold,
  size = 15,
  style,
  ...rest
}: TextProps & { tone?: Tone; bold?: boolean; size?: number }) {
  const { colors, shape } = useTheme();
  const color =
    tone === "muted"
      ? colors.textMuted
      : tone === "accent"
        ? colors.accentText
        : tone === "danger"
          ? colors.danger
          : colors.text;
  return (
    <Text
      {...rest}
      style={[
        {
          color,
          fontSize: size,
          fontFamily: bold ? shape.bodyBoldFont : shape.bodyFont,
        },
        style,
      ]}
    />
  );
}

/** Big titles in the theme's heading face (Instrument Serif in Field notes). */
export function Heading({ style, size = 30, ...rest }: TextProps & { size?: number }) {
  const { colors, shape } = useTheme();
  return (
    <Text
      accessibilityRole="header"
      {...rest}
      style={[
        {
          color: colors.text,
          fontSize: size,
          fontFamily: shape.headFont,
          letterSpacing: -0.2,
        },
        style,
      ]}
    />
  );
}

export function Card({ style, ...rest }: ViewProps) {
  const { colors, shape } = useTheme();
  return (
    <View
      {...rest}
      style={[
        {
          backgroundColor: colors.raised,
          borderRadius: shape.cardRadius,
          borderWidth: 1,
          borderColor: colors.border,
          padding: 16,
        },
        style,
      ]}
    />
  );
}

export type IconName = ComponentProps<typeof Feather>["name"];

/** Design B: buttons 48 tall, radius 24, padding 24, Lato 900 15; sheet primary 52 and full width. */
export function Button({
  label,
  onPress,
  kind = "primary",
  loading,
  disabled,
  icon,
  size = "md",
  full,
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  /** primary amber, tonal soft, outline bordered, danger outlined red, text link */
  kind?: "primary" | "secondary" | "tonal" | "outline" | "danger" | "text";
  loading?: boolean;
  disabled?: boolean;
  icon?: ReactNode | IconName;
  /** sm: 40 tall inside a 48 band (header actions); md 48; lg 52 (sheet primary) */
  size?: "sm" | "md" | "lg";
  full?: boolean;
  accessibilityLabel?: string;
}) {
  const { colors, shape, appTheme } = useTheme();
  const k = kind === "secondary" ? "tonal" : kind;
  const bg =
    k === "primary" ? colors.accent : k === "tonal" ? colors.soft : "transparent";
  const fg =
    k === "primary"
      ? colors.onAccent
      : k === "danger"
        ? colors.danger
        : k === "text"
          ? colors.accentText
          : colors.text;
  const border = k === "outline" || k === "danger" ? colors.border : bg;
  const off = disabled || loading;
  const height = size === "lg" ? 52 : size === "sm" ? 40 : 48;
  // Plain style array, not a function: NativeWind's interop drops
  // function-style `style` on Pressable, which left buttons unstyled.
  const [pressed, setPressed] = useState(false);
  const iconNode =
    typeof icon === "string" ? <Feather name={icon as IconName} size={18} color={fg} /> : icon;
  return (
    <Pressable
      accessibilityRole={k === "text" ? "link" : "button"}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      disabled={off}
      android_ripple={k === "text" ? undefined : { color: colors.tone, borderless: false }}
      style={[
        styles.button,
        {
          minHeight: height,
          paddingHorizontal: k === "text" ? 8 : size === "sm" ? 16 : 24,
          marginVertical: size === "sm" ? 4 : 0,
          backgroundColor: bg,
          borderRadius: Math.min(shape.controlRadius, height / 2),
          borderColor: border,
          borderWidth: k === "text" ? 0 : 1,
          alignSelf: full ? "stretch" : undefined,
          overflow: "hidden",
          opacity: off ? 0.6 : pressed && Platform.OS === "ios" ? 0.7 : 1,
        },
      ]}
    >
      {loading ? <ActivityIndicator color={fg} /> : iconNode}
      <Text
        style={{
          color: fg,
          fontSize: size === "lg" ? 16 : k === "text" || size === "sm" ? 14 : 15,
          fontFamily: appTheme === "classic" && k !== "text" ? "Lato_900Black" : shape.bodyBoldFont,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/** 24 dp icon in a 48 dp target. `disc` draws a 32-36 dp tone circle behind it. */
export function IconButton({
  name,
  label,
  onPress,
  color,
  disc,
  size = 22,
}: {
  name: IconName;
  label: string;
  onPress: () => void;
  color?: string;
  disc?: number;
  size?: number;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      android_ripple={{ color: colors.tone, borderless: true, radius: 24 }}
      style={styles.iconButton}
    >
      <View
        style={
          disc
            ? {
                width: disc,
                height: disc,
                borderRadius: disc / 2,
                backgroundColor: colors.tone,
                alignItems: "center",
                justifyContent: "center",
              }
            : undefined
        }
      >
        <Feather name={name} size={size} color={color ?? colors.text} />
      </View>
    </Pressable>
  );
}

/** Filter chip: 32 dp visual in a 48 dp hit area, radius 16. Selected is soft with a check. */
export function Chip({
  label,
  selected,
  onPress,
  check = true,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  check?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={{ minHeight: 48, justifyContent: "center", maxWidth: "100%" }}
    >
      <View
        style={{
          height: 32,
          paddingHorizontal: 14,
          borderRadius: 16,
          flexDirection: "row",
          alignItems: "center",
          gap: 6,
          borderWidth: 1,
          borderColor: selected ? colors.soft : colors.border,
          backgroundColor: selected ? colors.soft : "transparent",
        }}
      >
        {selected && check ? <Feather name="check" size={14} color={colors.text} /> : null}
        <Text
          numberOfLines={1}
          style={{
            flexShrink: 1,
            fontSize: 13,
            color: colors.text,
            fontFamily: Platform.OS === "android" ? undefined : "Lato_700Bold",
            fontWeight: Platform.OS === "android" ? "500" : undefined,
          }}
        >
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

/** Segmented toggle: 48 dp track, 40 dp thumb, radius 24/20. Whole half is the target. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  compact,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  /** Hug content (min 64 per option) instead of filling the width. */
  compact?: boolean;
}) {
  const { colors, shape } = useTheme();
  const r = Math.min(shape.controlRadius, 24);
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      style={{
        flexDirection: "row",
        padding: 4,
        height: 48,
        borderRadius: r,
        backgroundColor: colors.tone,
        alignSelf: compact ? "flex-start" : "stretch",
      }}
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            onPress={() => onChange(o.value)}
            style={{
              flex: compact ? undefined : 1,
              minWidth: 64,
              paddingHorizontal: compact ? 12 : 0,
              height: 40,
              borderRadius: Math.max(r - 4, 0),
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: on ? colors.accent : "transparent",
            }}
          >
            <AppText bold size={compact ? 13 : 14} style={{ color: on ? colors.onAccent : colors.text }}>
              {o.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Drawn checklist for empty states (150 x 120). */
export function EmptyArt() {
  const { colors } = useTheme();
  return (
    <Svg width={150} height={120} viewBox="0 0 150 120" accessible={false}>
      <Rect x={28} y={14} width={94} height={96} rx={14} fill={colors.raised} stroke={colors.border} strokeWidth={2} />
      <Rect x={58} y={6} width={34} height={16} rx={6} fill={colors.accent} />
      <Circle cx={48} cy={44} r={6} fill="none" stroke={colors.accent} strokeWidth={2.5} />
      <Rect x={62} y={40} width={42} height={8} rx={4} fill={colors.empty} />
      <Circle cx={48} cy={66} r={6} fill="none" stroke={colors.empty} strokeWidth={2.5} />
      <Rect x={62} y={62} width={34} height={8} rx={4} fill={colors.empty} />
      <Circle cx={48} cy={88} r={6} fill="none" stroke={colors.empty} strokeWidth={2.5} />
      <Rect x={62} y={84} width={26} height={8} rx={4} fill={colors.empty} />
      <Path d="M44 44l3 3 6-6" stroke={colors.accent} strokeWidth={2.5} fill="none" strokeLinecap="round" />
    </Svg>
  );
}

/** Illustration, title 22/900, body 15, primary 52 + optional text link 48. */
export function EmptyState({
  title,
  body,
  action,
  onAction,
  link,
  onLink,
}: {
  title: string;
  body: string;
  action?: string;
  onAction?: () => void;
  link?: string;
  onLink?: () => void;
}) {
  return (
    <View style={{ alignItems: "center", justifyContent: "center", gap: 12, paddingHorizontal: 32, paddingVertical: 40 }}>
      <EmptyArt />
      <Heading size={22} style={{ textAlign: "center" }}>
        {title}
      </Heading>
      <AppText tone="muted" style={{ textAlign: "center", lineHeight: 22 }}>
        {body}
      </AppText>
      {action && onAction ? <Button label={action} onPress={onAction} size="lg" /> : null}
      {link && onLink ? <Button label={link} kind="text" onPress={onLink} /> : null}
    </View>
  );
}

/**
 * Material list item: leading 24 icon, title + supporting text, 56/72 tall.
 * Android has no chevron; iOS keeps the chevron convention.
 */
export function ListItem({
  icon,
  title,
  subtitle,
  onPress,
  trailing,
  first,
}: {
  icon: IconName;
  title: string;
  subtitle?: string;
  onPress?: () => void;
  trailing?: ReactNode;
  first?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole={onPress ? "button" : undefined}
      onPress={onPress}
      disabled={!onPress}
      android_ripple={onPress ? { color: colors.tone } : undefined}
      style={{
        minHeight: subtitle ? 72 : 56,
        paddingHorizontal: 16,
        flexDirection: "row",
        alignItems: "center",
        gap: 16,
        borderTopWidth: first ? 0 : 1,
        borderTopColor: colors.border,
      }}
    >
      <Feather name={icon} size={22} color={colors.textMuted} />
      <View style={{ flex: 1 }}>
        <AppText size={16}>{title}</AppText>
        {subtitle ? (
          <AppText size={13} tone="muted">
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {trailing ??
        (onPress && Platform.OS === "ios" ? <Feather name="chevron-right" size={20} color={colors.textMuted} /> : null)}
    </Pressable>
  );
}

/** Card that holds ListItems (no padding, clips the dividers). */
export function ListGroup({ children }: { children: ReactNode }) {
  const { colors, shape } = useTheme();
  return (
    <View
      style={{
        backgroundColor: colors.raised,
        borderRadius: shape.cardRadius,
        borderWidth: 1,
        borderColor: colors.border,
        overflow: "hidden",
      }}
    >
      {children}
    </View>
  );
}

export const Field = forwardRef<
  TextInputInstance,
  TextInputProps & { label: string; error?: string | null }
>(function Field({ label, error, style, ...rest }, ref) {
  const { colors, shape } = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <AppText size={13} tone="muted" bold>
        {label}
      </AppText>
      <TextInput
        ref={ref}
        placeholderTextColor={colors.textMuted}
        accessibilityLabel={label}
        {...rest}
        style={[
          styles.input,
          {
            color: colors.text,
            backgroundColor: colors.raised,
            borderColor: error ? colors.danger : colors.border,
            borderRadius: Math.min(shape.controlRadius, 12),
            fontFamily: shape.bodyFont,
          },
          style,
        ]}
      />
      {error ? (
        <AppText size={12} tone="danger">
          {error}
        </AppText>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  button: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  iconButton: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  input: {
    minHeight: Platform.OS === "android" ? 56 : 48,
    paddingHorizontal: 14,
    borderWidth: 1,
    fontSize: 16,
  },
});
