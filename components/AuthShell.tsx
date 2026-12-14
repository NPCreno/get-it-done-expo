import type { PropsWithChildren } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppText, Heading } from "@/components/ui";
import { useTheme } from "@/theme/ThemeProvider";

export function AuthShell({
  title,
  subtitle,
  children,
}: PropsWithChildren<{ title: string; subtitle: string }>) {
  const { colors } = useTheme();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, justifyContent: "center", padding: 24, gap: 24 }}
          keyboardShouldPersistTaps="handled"
        >
          <View style={{ gap: 6 }}>
            <AppText tone="accent" bold size={13} style={{ letterSpacing: 1 }}>
              GET IT DONE
            </AppText>
            <Heading size={36}>{title}</Heading>
            <AppText tone="muted">{subtitle}</AppText>
          </View>
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** Render's free instance sleeps; the first call can take close to a minute. */
export function WakeHint({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <AppText tone="muted" size={13} style={{ textAlign: "center" }}>
      Waking the server. The first sign-in of the day can take up to a minute.
    </AppText>
  );
}
