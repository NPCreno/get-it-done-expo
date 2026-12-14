import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { Alert, Pressable, ScrollView, View } from "react-native";
import { router } from "expo-router";
import { AppText, Button, Card } from "@/components/ui";
import { errorMessage } from "@/lib/api/errors";
import { getProfile, saveAppearance } from "@/lib/api/user";
import { useSession } from "@/lib/auth/session";
import { useTheme } from "@/theme/ThemeProvider";
import {
  APP_THEME_LABEL,
  APP_THEMES,
  PALETTES,
  THEME_MODES,
  toAppTheme,
  toThemeMode,
  type AppTheme,
  type ThemeMode,
} from "@/theme/tokens";

const MODE_LABEL: Record<ThemeMode, string> = { system: "System", light: "Light", dark: "Dark" };

export default function ProfileScreen() {
  const theme = useTheme();
  const { colors, shape } = theme;
  const user = useSession((s) => s.user);
  const appearance = useSession((s) => s.appearance);
  const setAppearance = useSession((s) => s.setAppearance);
  const signOut = useSession((s) => s.signOut);
  const userId = user?.user_id ?? "";
  const queryClient = useQueryClient();

  const profile = useQuery({
    queryKey: ["profile", userId],
    queryFn: () => getProfile(userId),
    enabled: !!userId,
  });

  // The account's saved theme wins when it loads (it may have changed on the web).
  useEffect(() => {
    if (profile.data) {
      setAppearance({
        appTheme: toAppTheme(profile.data.appTheme),
        mode: toThemeMode(profile.data.theme),
      });
    }
  }, [profile.data, setAppearance]);

  const save = useMutation({
    mutationFn: (body: { theme?: ThemeMode; appTheme?: AppTheme }) =>
      saveAppearance(userId, body),
    onSuccess: (data) => queryClient.setQueryData(["profile", userId], data),
    onError: (e) => Alert.alert("Theme not saved", errorMessage(e)),
  });

  function pick(next: { appTheme?: AppTheme; mode?: ThemeMode }) {
    setAppearance(next);
    save.mutate({ appTheme: next.appTheme, theme: next.mode });
  }

  function confirmSignOut() {
    Alert.alert("Sign out?", "You'll need your password to sign back in.", [
      { text: "Cancel", style: "cancel" },
      { text: "Sign out", style: "destructive", onPress: () => signOut() },
    ]);
  }

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: colors.surface }}
      contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 120 }}
    >
      <Card style={{ gap: 2 }}>
        <AppText size={20} bold>{profile.data?.fullname ?? user?.fullname}</AppText>
        <AppText tone="muted">@{profile.data?.username ?? user?.username}</AppText>
        <AppText tone="muted">{profile.data?.email ?? user?.email}</AppText>
      </Card>

      <View style={{ gap: 8 }}>
        <AppText tone="muted" bold size={13}>THEME</AppText>
        <Card style={{ gap: 14 }}>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {APP_THEMES.map((t) => {
              const selected = appearance.appTheme === t;
              const swatch = PALETTES[t][theme.scheme];
              return (
                <Pressable
                  key={t}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`${APP_THEME_LABEL[t]} theme`}
                  onPress={() => pick({ appTheme: t })}
                  style={{
                    flex: 1,
                    padding: 10,
                    gap: 8,
                    borderRadius: 12,
                    borderWidth: selected ? 2 : 1,
                    borderColor: selected ? colors.accentText : colors.border,
                    backgroundColor: swatch.surface,
                  }}
                >
                  <View style={{ flexDirection: "row", gap: 4 }}>
                    <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: swatch.accent }} />
                    <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: swatch.raised, borderWidth: 1, borderColor: swatch.border }} />
                  </View>
                  <AppText size={13} bold style={{ color: swatch.text }}>{APP_THEME_LABEL[t]}</AppText>
                </Pressable>
              );
            })}
          </View>
          <View
            accessibilityRole="radiogroup"
            style={{ flexDirection: "row", backgroundColor: colors.sunken, borderRadius: 12, padding: 3 }}
          >
            {THEME_MODES.map((m) => {
              const selected = appearance.mode === m;
              return (
                <Pressable
                  key={m}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  onPress={() => pick({ mode: m })}
                  style={{
                    flex: 1,
                    paddingVertical: 8,
                    alignItems: "center",
                    borderRadius: 10,
                    backgroundColor: selected ? colors.raised : "transparent",
                  }}
                >
                  <AppText size={14} bold={selected}>{MODE_LABEL[m]}</AppText>
                </Pressable>
              );
            })}
          </View>
        </Card>
      </View>

      <Pressable accessibilityRole="button" onPress={() => router.push("/profile/whats-new")}>
        <Card style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <AppText>What&apos;s new</AppText>
          <AppText tone="muted">›</AppText>
        </Card>
      </Pressable>

      <Button label="Sign out" kind="danger" onPress={confirmSignOut} />
      <AppText tone="muted" size={12} style={{ textAlign: "center", fontFamily: shape.bodyFont }}>
        Theme changes save to your account and show on the web too.
      </AppText>
    </ScrollView>
  );
}
