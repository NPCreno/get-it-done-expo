import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import Constants from "expo-constants";
import { Alert, Platform, Pressable, ScrollView, View } from "react-native";
import { router } from "expo-router";
import {
  AppText,
  Button,
  ListGroup,
  ListItem,
  Segmented,
} from "@/components/ui";
import {
  BigTitle,
  HeaderOverlay,
  useHeaderScroll,
} from "@/components/BigHeader";
import { PickRow } from "@/components/task/bits";
import { errorMessage } from "@/lib/api/errors";
import { getProfile, saveAppearance } from "@/lib/api/user";
import { useSession } from "@/lib/auth/session";
import { TIMER_STYLE_LABEL, TIMER_STYLES, useTimerStyle } from "@/lib/timerStyle";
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

const MODE_LABEL: Record<ThemeMode, string> = {
  system: "System",
  light: "Light",
  dark: "Dark",
};

export default function ProfileScreen() {
  const theme = useTheme();
  const { colors, shape } = theme;
  const user = useSession((s) => s.user);
  const appearance = useSession((s) => s.appearance);
  const setAppearance = useSession((s) => s.setAppearance);
  const signOut = useSession((s) => s.signOut);
  const userId = user?.user_id ?? "";
  const queryClient = useQueryClient();
  const android = Platform.OS === "android";
  const header = useHeaderScroll();
  const [themeOpen, setThemeOpen] = useState(false);
  const [timerOpen, setTimerOpen] = useState(false);
  const timerStyle = useTimerStyle((s) => s.style);
  const chooseTimerStyle = useTimerStyle((s) => s.choose);
  const version = Constants.expoConfig?.version ?? "1.0.0";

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

  const fullname = profile.data?.fullname ?? user?.fullname ?? "";
  const initials =
    fullname
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join("") || "?";

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        onScroll={android ? header.onScroll : undefined}
        scrollEventThrottle={16}
        style={{ backgroundColor: colors.surface }}
        contentContainerStyle={{ paddingBottom: 120 }}
      >
        {android ? <BigTitle title="Profile" /> : null}
        <View
          style={{
            paddingHorizontal: 16,
            paddingTop: android ? 0 : 16,
            gap: 16,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
            <View
              accessibilityElementsHidden
              importantForAccessibility="no"
              style={{
                width: 56,
                height: 56,
                borderRadius: 28,
                backgroundColor: colors.soft,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <AppText
                style={{
                  fontSize: 18,
                  fontFamily: shape.headFont,
                  color: colors.accentText,
                }}
              >
                {initials}
              </AppText>
            </View>
            <View style={{ flex: 1 }}>
              <AppText size={17} bold numberOfLines={1}>
                {fullname}
              </AppText>
              <AppText size={13} tone="muted" numberOfLines={1}>
                @{profile.data?.username ?? user?.username} · Free plan
              </AppText>
            </View>
          </View>

          <AppText size={13} tone="muted" bold accessibilityRole="header" style={{ marginBottom: -8 }}>
            Preferences
          </AppText>
          <ListGroup>
            <ListItem
              first
              icon="moon"
              title="Theme"
              subtitle={`${APP_THEME_LABEL[appearance.appTheme]} · ${MODE_LABEL[appearance.mode]}`}
              onPress={() => setThemeOpen((v) => !v)}
              trailing={
                <AppText tone="muted" size={13}>
                  {themeOpen ? "Hide" : "Change"}
                </AppText>
              }
            />
            {themeOpen ? (
              <View
                style={{ paddingHorizontal: 16, paddingBottom: 16, gap: 14 }}
              >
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
                          minHeight: 64,
                          padding: 10,
                          gap: 8,
                          borderRadius: 12,
                          borderWidth: selected ? 2 : 1,
                          borderColor: selected
                            ? colors.accentText
                            : colors.border,
                          backgroundColor: swatch.surface,
                        }}
                      >
                        <View style={{ flexDirection: "row", gap: 4 }}>
                          <View
                            style={{
                              width: 14,
                              height: 14,
                              borderRadius: 7,
                              backgroundColor: swatch.accent,
                            }}
                          />
                          <View
                            style={{
                              width: 14,
                              height: 14,
                              borderRadius: 7,
                              backgroundColor: swatch.raised,
                              borderWidth: 1,
                              borderColor: swatch.border,
                            }}
                          />
                        </View>
                        <AppText size={13} bold style={{ color: swatch.text }}>
                          {APP_THEME_LABEL[t]}
                        </AppText>
                      </Pressable>
                    );
                  })}
                </View>
                <Segmented
                  label="Mode"
                  value={appearance.mode}
                  onChange={(m) => pick({ mode: m })}
                  options={THEME_MODES.map((m) => ({
                    value: m,
                    label: MODE_LABEL[m],
                  }))}
                />
                <AppText tone="muted" size={12}>
                  Theme changes save to your account and show on the web too.
                </AppText>
              </View>
            ) : null}
            <ListItem
              icon="clock"
              title="Timer style"
              subtitle={TIMER_STYLE_LABEL[timerStyle]}
              onPress={() => setTimerOpen((v) => !v)}
              trailing={
                <AppText tone="muted" size={13}>
                  {timerOpen ? "Hide" : "Change"}
                </AppText>
              }
            />
            {timerOpen ? (
              <View accessibilityRole="radiogroup" accessibilityLabel="Timer style" style={{ paddingHorizontal: 16, paddingBottom: 8 }}>
                {TIMER_STYLES.map((t) => (
                  <PickRow
                    key={t}
                    lead={null}
                    label={TIMER_STYLE_LABEL[t]}
                    checked={timerStyle === t}
                    onPress={() => chooseTimerStyle(t)}
                  />
                ))}
                <AppText tone="muted" size={12} style={{ paddingVertical: 8 }}>
                  Saved on this device only.
                </AppText>
              </View>
            ) : null}
            <ListItem
              icon="gift"
              title="What’s new"
              subtitle={version}
              onPress={() => router.push("/profile/whats-new")}
            />
          </ListGroup>

          <ListGroup>
            <ListItem
              first
              icon="user"
              title="Account"
              subtitle={profile.data?.email ?? user?.email ?? undefined}
            />
          </ListGroup>

          <Button
            label="Sign out"
            kind="danger"
            icon="log-out"
            onPress={confirmSignOut}
          />
        </View>
      </ScrollView>
      {android ? (
        <HeaderOverlay title="Profile" collapsed={header.collapsed} />
      ) : null}
    </View>
  );
}
