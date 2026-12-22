import { forwardRef, useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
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
        { backgroundColor: colors.raised, borderRadius: shape.cardRadius, padding: 14 },
        style,
      ]}
    />
  );
}

export function Button({
  label,
  onPress,
  kind = "primary",
  loading,
  disabled,
  icon,
}: {
  label: string;
  onPress: () => void;
  kind?: "primary" | "secondary" | "danger";
  loading?: boolean;
  disabled?: boolean;
  icon?: ReactNode;
}) {
  const { colors, shape } = useTheme();
  const bg =
    kind === "primary" ? colors.accent : kind === "danger" ? "transparent" : colors.raised;
  const fg =
    kind === "primary" ? colors.onAccent : kind === "danger" ? colors.danger : colors.text;
  const off = disabled || loading;
  // Plain style array, not a function: NativeWind's interop drops
  // function-style `style` on Pressable, which left buttons unstyled.
  const [pressed, setPressed] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      disabled={off}
      style={[
        styles.button,
        {
          backgroundColor: bg,
          borderRadius: Math.min(shape.controlRadius, 24),
          borderColor: kind === "primary" ? bg : colors.border,
          opacity: off ? 0.6 : pressed ? 0.85 : 1,
        },
      ]}
    >
      {loading ? <ActivityIndicator color={fg} /> : icon}
      <AppText bold style={{ color: fg }}>
        {label}
      </AppText>
    </Pressable>
  );
}

export const Field = forwardRef<
  TextInput,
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
            borderRadius: Math.min(shape.controlRadius, 14),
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
    minHeight: 48,
    paddingHorizontal: 18,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  input: {
    minHeight: 48,
    paddingHorizontal: 14,
    borderWidth: 1,
    fontSize: 16,
  },
});
