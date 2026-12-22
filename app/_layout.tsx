import { InstrumentSerif_400Regular } from "@expo-google-fonts/instrument-serif";
import { Lato_400Regular, Lato_700Bold, Lato_900Black } from "@expo-google-fonts/lato";
import { Manrope_400Regular, Manrope_700Bold } from "@expo-google-fonts/manrope";
import { Poppins_600SemiBold } from "@expo-google-fonts/poppins";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useFonts } from "expo-font";
import { router, Stack } from "expo-router";
import { startFocusWiring, useFocus } from "@/lib/focus";
import { useTimerStyle } from "@/lib/timerStyle";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState } from "react";
import { Platform } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Snackbar } from "@/components/Snackbar";
import { ApiError } from "@/lib/api/errors";
import { useSession } from "@/lib/auth/session";
import { ThemeProvider, useTheme } from "@/theme/ThemeProvider";

/** Design B: Android bottom sheet top corners 28; iOS form sheet 24. */
const SHEET_RADIUS = Platform.OS === "android" ? 28 : 24;

const EDITOR_OPTIONS = {
  presentation: "transparentModal",
  animation: "none",
  headerShown: false,
  contentStyle: { backgroundColor: "transparent" },
} as const;

SplashScreen.preventAutoHideAsync().catch(() => undefined);

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // A 401 here means the refresh already failed: retrying won't help.
        retry: (count, error) =>
          !(error instanceof ApiError && error.status < 500) && count < 2,
      },
    },
  });
}

function RootStack() {
  const theme = useTheme();
  const status = useSession((s) => s.status);
  const signedIn = status === "signedIn";
  // Signing in swaps the auth screens for the tabs. The "/" redirect can run before the
  // tabs are registered and then does nothing (blank screen), so go there once they are.
  const wasSignedIn = useRef(signedIn);
  useEffect(() => {
    if (signedIn && !wasSignedIn.current) router.replace("/today");
    wasSignedIn.current = signedIn;
  }, [signedIn]);
  // Focus timer: restore it, finish it if its end passed, handle notification buttons.
  useEffect(() => (signedIn ? startFocusWiring() : undefined), [signedIn]);
  useEffect(() => {
    if (status === "signedOut") void useFocus.getState().reset();
  }, [status]);
  return (
    <>
      <StatusBar style={theme.scheme === "dark" ? "light" : "dark"} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.colors.surface },
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="(tabs)" />
          {/* The task editor draws its own sheet (components/BottomSheet). */}
          <Stack.Screen name="new-task" options={EDITOR_OPTIONS} />
          <Stack.Screen name="edit-task" options={EDITOR_OPTIONS} />
          <Stack.Screen
            name="new-project"
            options={{
              presentation: "formSheet",
              sheetAllowedDetents: [0.6, 1],
              sheetGrabberVisible: true,
              sheetCornerRadius: SHEET_RADIUS,
              headerShown: false,
            }}
          />
          <Stack.Screen
            name="add-widget"
            options={{
              presentation: "formSheet",
              sheetAllowedDetents: [0.6, 1],
              sheetGrabberVisible: true,
              sheetCornerRadius: SHEET_RADIUS,
              headerShown: false,
            }}
          />
          <Stack.Screen
            name="focus"
            options={{
              presentation: "formSheet",
              sheetAllowedDetents: [0.92],
              sheetGrabberVisible: true,
              sheetCornerRadius: SHEET_RADIUS,
              headerShown: false,
            }}
          />
        </Stack.Protected>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
      </Stack>
      {signedIn ? <Snackbar /> : null}
    </>
  );
}

export default function RootLayout() {
  const [queryClient] = useState(makeQueryClient);
  const status = useSession((s) => s.status);
  const hydrate = useSession((s) => s.hydrate);
  const [fontsLoaded, fontError] = useFonts({
    InstrumentSerif_400Regular,
    Lato_400Regular,
    Lato_700Bold,
    Lato_900Black,
    Manrope_400Regular,
    Manrope_700Bold,
    Poppins_600SemiBold,
  });

  useEffect(() => {
    hydrate();
    void useTimerStyle.getState().load();
  }, [hydrate]);

  // Signing out (or a dead refresh token) drops every cached query.
  useEffect(() => {
    if (status === "signedOut") queryClient.clear();
  }, [status, queryClient]);

  const ready = (fontsLoaded || !!fontError) && status !== "loading";
  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => undefined);
  }, [ready]);

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider>
            <RootStack />
          </ThemeProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
