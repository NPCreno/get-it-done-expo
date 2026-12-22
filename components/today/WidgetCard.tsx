import { createContext, useContext, type ReactNode } from "react";
import { Pressable, View, type StyleProp, type ViewStyle } from "react-native";
import { AppText } from "@/components/ui";
import { useTheme } from "@/theme/ThemeProvider";

/** Edit mode: EditableWidget hands its footer (grip, size, remove) to the card. */
export const EditFooter = createContext<ReactNode>(null);
/** True while widgets are being arranged: rows inside don't open tasks then. */
export const useWidgetEditing = () => useContext(EditFooter) !== null;

/** Design B widget card: 1 dp border, radius 16, padding 16, title Lato 700 15. */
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
  const footer = useContext(EditFooter);
  return (
    <View
      style={[
        {
          backgroundColor: colors.raised,
          borderRadius: Math.max(shape.cardRadius, 16),
          borderWidth: footer ? 2 : 1,
          borderStyle: footer ? "dashed" : "solid",
          borderColor: footer ? colors.accent : colors.border,
          padding: footer ? 15 : 16,
          gap: 12,
          flexGrow: 1,
        },
        style,
      ]}
    >
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <AppText size={15} bold accessibilityRole="header">
          {title}
        </AppText>
        {link && onLink ? (
          <Pressable accessibilityRole="link" hitSlop={14} onPress={onLink}>
            <AppText size={13} tone="accent" bold>
              {link} ›
            </AppText>
          </Pressable>
        ) : null}
      </View>
      {footer ? <View pointerEvents="none" style={{ gap: 12 }}>{children}</View> : children}
      {footer}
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
