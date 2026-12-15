import type { ReactNode } from "react";
import { Pressable, View, type StyleProp, type ViewStyle } from "react-native";
import { AppText } from "@/components/ui";
import { useTheme } from "@/theme/ThemeProvider";

/** Solid widget card (no glass). Title 12/600 muted, optional link on the right. */
export function WidgetCard({
  title,
  link,
  onLink,
  children,
  style,
}: {
  title: string;
  link?: string;
  onLink?: () => void;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors, shape } = useTheme();
  return (
    <View
      style={[
        {
          backgroundColor: colors.raised,
          borderRadius: Math.max(shape.cardRadius, 16),
          borderWidth: 1,
          borderColor: colors.border,
          padding: 14,
          gap: 10,
          flexGrow: 1,
        },
        style,
      ]}
    >
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <AppText size={12} tone="muted" bold accessibilityRole="header">
          {title}
        </AppText>
        {link && onLink ? (
          <Pressable accessibilityRole="link" hitSlop={10} onPress={onLink}>
            <AppText size={12} tone="accent" bold>
              {link} ›
            </AppText>
          </Pressable>
        ) : null}
      </View>
      {children}
    </View>
  );
}

/** Loading, error (tap to retry) or the content. */
export function WidgetBody({
  loading,
  error,
  onRetry,
  children,
}: {
  loading: boolean;
  error: unknown;
  onRetry: () => void;
  children: ReactNode;
}) {
  if (loading) {
    return (
      <AppText size={13} tone="muted">
        Loading…
      </AppText>
    );
  }
  if (error) {
    return (
      <Pressable accessibilityRole="button" onPress={onRetry}>
        <AppText size={13} tone="danger">
          {"Couldn't load. Tap to retry."}
        </AppText>
      </Pressable>
    );
  }
  return <>{children}</>;
}
