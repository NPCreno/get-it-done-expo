import type { NativeStackNavigationOptions } from "expo-router";
import { Platform } from "react-native";
import type { Theme } from "@/theme/tokens";

/**
 * Native nav bar per tab. iOS: large title, transparent so iOS 26 draws Liquid
 * Glass (older iOS gets the standard blur). Android: Material top app bar on the page colour.
 */
export function tabStackOptions(theme: Theme): NativeStackNavigationOptions {
  const { colors, shape } = theme;
  const common: NativeStackNavigationOptions = {
    contentStyle: { backgroundColor: colors.surface },
    headerTintColor: colors.accentText,
    headerTitleStyle: { color: colors.text, fontFamily: shape.bodyBoldFont },
    headerShadowVisible: false,
  };
  if (Platform.OS === "ios") {
    // iOS 26 blurs content under the bar itself (scroll edge effect); a second blur overlaps it.
    const systemBlursEdges = parseInt(String(Platform.Version), 10) >= 26;
    return {
      ...common,
      headerLargeTitle: true,
      headerTransparent: true,
      headerLargeTitleShadowVisible: false,
      headerLargeStyle: { backgroundColor: "transparent" },
      headerLargeTitleStyle: { color: colors.text, fontFamily: shape.headFont },
      ...(systemBlursEdges
        ? {}
        : { headerBlurEffect: theme.scheme === "dark" ? "systemChromeMaterialDark" : "systemChromeMaterialLight" }),
    };
  }
  // Android (design B): tab roots draw their own big title (components/BigHeader);
  // pushed screens turn the native header back on.
  return {
    ...common,
    headerShown: false,
    headerStyle: { backgroundColor: colors.surface },
    headerTitleStyle: { color: colors.text, fontFamily: shape.headFont, fontSize: 24 },
  };
}
