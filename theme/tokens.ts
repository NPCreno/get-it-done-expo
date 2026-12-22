/**
 * Theme tokens, copied from the web app (get-it-done-FE src/styles/theme-tokens.css,
 * the R1 role tokens), so a user's theme looks the same on web and phone.
 * Families match the API: appTheme = classic | calm | field (null = classic).
 * Modes match the API: theme = light | dark | system (null = system).
 */

import { Platform } from "react-native";

export type AppTheme = "classic" | "calm" | "field";
export type ThemeMode = "light" | "dark" | "system";
export type Scheme = "light" | "dark";

export const APP_THEMES: AppTheme[] = ["classic", "calm", "field"];
export const THEME_MODES: ThemeMode[] = ["system", "light", "dark"];

export const APP_THEME_LABEL: Record<AppTheme, string> = {
  classic: "Classic",
  calm: "Calm",
  field: "Field notes",
};

export type Palette = {
  /** Page background */
  surface: string;
  /** Widget cards, rows, day pills */
  raised: string;
  /** Inputs, tracks, empty bars */
  sunken: string;
  border: string;
  borderStrong: string;
  text: string;
  textMuted: string;
  /** Fills: selected day, checked box, today's bar */
  accent: string;
  onAccent: string;
  /** Accent as text (links, selected tab). Classic light uses dark amber: amber fails as text. */
  accentText: string;
  accentSubtle: string;
  danger: string;
  completed: string;
  warning: string;
};

/** Extra roles from design B (Brand-forward). Derived for themes that don't set them. */
export type Colors = Palette & {
  /** Selected chip, tonal button, avatar, nav indicator */
  soft: string;
  /** Segmented track, pressed fill, close button disc */
  tone: string;
  /** Ring track and empty chart bars (3:1 on cards) */
  empty: string;
  /** Bottom sheet background */
  sheet: string;
  /** Bottom nav background */
  nav: string;
  /** Timer break colours and dial ticks (web: --brk, --on-brk, --brk-sub, --brk-wedge, --tick). */
  brk: string;
  onBrk: string;
  brkSub: string;
  brkWedge: string;
  tick: string;
};

const TIMER: Record<Scheme, Pick<Colors, "brk" | "onBrk" | "brkSub" | "brkWedge" | "tick">> = {
  light: { brk: "#19768D", onBrk: "#FFFFFF", brkSub: "#C7E6EE", brkWedge: "#219EBC", tick: "#B8B8B8" },
  dark: { brk: "#59B6CD", onBrk: "#111317", brkSub: "#08272F", brkWedge: "#219EBC", tick: "#4B5563" },
};

export const PALETTES: Record<AppTheme, Record<Scheme, Palette>> = {
  classic: {
    light: {
      surface: "#EEEEEE",
      raised: "#FFFFFF",
      sunken: "#F3F4F6",
      border: "#E0E0E0",
      borderStrong: "#8A847A",
      text: "#333333",
      textMuted: "#676767",
      accent: "#FEAD03",
      onAccent: "#333333",
      accentText: "#7F5601",
      accentSubtle: "#FEEAC0",
      danger: "#BE2E2B",
      completed: "#2B8A46",
      warning: "#A84A00",
    },
    dark: {
      surface: "#0D0E12",
      raised: "#111317",
      sunken: "#0A0B0E",
      border: "#1F2937",
      borderStrong: "#6B7280",
      text: "#FFFFFF",
      textMuted: "#9CA3AF",
      accent: "#FEAD03",
      onAccent: "#333333",
      accentText: "#FEAD03",
      accentSubtle: "#3F2B01",
      danger: "#BE2E2B",
      completed: "#53D86A",
      warning: "#FBBF24",
    },
  },
  calm: {
    light: {
      surface: "#F8F7F4",
      raised: "#FFFFFF",
      sunken: "#F1EFEA",
      border: "#E3E0D9",
      borderStrong: "#8A847A",
      text: "#1C1A17",
      textMuted: "#5C574F",
      accent: "#FEAD03",
      onAccent: "#1C1A17",
      accentText: "#8A5600",
      accentSubtle: "#FFF3D1",
      danger: "#C21F1B",
      completed: "#2B8A46",
      warning: "#A84A00",
    },
    dark: {
      surface: "#141311",
      raised: "#1E1C19",
      sunken: "#0F0E0C",
      border: "#34312C",
      borderStrong: "#6E695F",
      text: "#F3F1EC",
      textMuted: "#ADA79B",
      accent: "#FEAD03",
      onAccent: "#1C1A17",
      accentText: "#FEAD03",
      accentSubtle: "#3A2E10",
      danger: "#FF6B67",
      completed: "#53D86A",
      warning: "#FF9A5A",
    },
  },
  field: {
    light: {
      surface: "#F3F6F1",
      raised: "#FFFFFF",
      sunken: "#E8EEE6",
      border: "#D5DED3",
      borderStrong: "#7C8A80",
      text: "#14201A",
      textMuted: "#4F5E55",
      accent: "#1F5C46",
      onAccent: "#FFFFFF",
      accentText: "#1F5C46",
      accentSubtle: "#DDEEE4",
      danger: "#B3261E",
      completed: "#1F5C46",
      warning: "#7A5200",
    },
    dark: {
      surface: "#0F1512",
      raised: "#18211C",
      sunken: "#0A0F0C",
      border: "#2A372F",
      borderStrong: "#6A7A70",
      text: "#EEF3EE",
      textMuted: "#A3B2A8",
      accent: "#7FD1A8",
      onAccent: "#0F1512",
      accentText: "#7FD1A8",
      accentSubtle: "#1D3A2D",
      danger: "#FF8A80",
      completed: "#7FD1A8",
      warning: "#F2B84B",
    },
  },
};

/**
 * Design B "Brand-forward" Classic palette, Android only this round
 * (iOS keeps the web palette). Values from the B detailed spec.
 */
const ANDROID_CLASSIC: Record<Scheme, Colors> = {
  light: {
    surface: "#F6F5F2",
    raised: "#FFFFFF",
    sunken: "#F0EEE9",
    border: "#DCD8D0",
    borderStrong: "#8A847A",
    text: "#1C1B19",
    textMuted: "#5E5A54",
    accent: "#FEAD03",
    onAccent: "#2A2100",
    accentText: "#7F5601",
    accentSubtle: "#FFE7B0",
    danger: "#B3261E",
    completed: "#2B8A46",
    warning: "#A84A00",
    soft: "#FFE7B0",
    tone: "#F0EEE9",
    empty: "#D9D5CC",
    sheet: "#FFFFFF",
    nav: "#FFFFFF",
    ...TIMER.light,
  },
  dark: {
    surface: "#121316",
    raised: "#1C1E22",
    sunken: "#25282E",
    border: "#33373F",
    borderStrong: "#6B7280",
    text: "#F2F2F2",
    textMuted: "#B0B5BD",
    accent: "#FEAD03",
    onAccent: "#2A2100",
    accentText: "#FFC24D",
    accentSubtle: "#3F2E06",
    danger: "#FF8A80",
    completed: "#53D86A",
    warning: "#FBBF24",
    soft: "#3F2E06",
    tone: "#25282E",
    empty: "#4A505A",
    sheet: "#22252A",
    nav: "#1A1C20",
    ...TIMER.dark,
  },
};

function withExtras(p: Palette, scheme: Scheme): Colors {
  return {
    ...p,
    soft: p.accentSubtle,
    tone: p.sunken,
    empty: scheme === "dark" ? p.borderStrong : p.border,
    sheet: p.raised,
    nav: p.raised,
    ...TIMER[scheme],
  };
}

/** Shape and type per family (web: --dash-r-card, --f-head, --r-ctl). */
export type Shape = {
  cardRadius: number;
  controlRadius: number;
  dayRadius: number;
  /** Font family for big titles; undefined = system font */
  headFont?: string;
  headWeight: "400" | "600" | "700";
  bodyFont?: string;
  bodyBoldFont?: string;
};

export const SHAPES: Record<AppTheme, Shape> = {
  classic: {
    cardRadius: 12,
    controlRadius: 12,
    dayRadius: 12,
    headFont: "Lato_900Black",
    headWeight: "700",
    bodyFont: "Lato_400Regular",
    bodyBoldFont: "Lato_700Bold",
  },
  calm: {
    cardRadius: 14,
    controlRadius: 10,
    dayRadius: 14,
    headFont: "Poppins_600SemiBold",
    headWeight: "600",
    bodyFont: "Lato_400Regular",
    bodyBoldFont: "Lato_700Bold",
  },
  field: {
    cardRadius: 20,
    controlRadius: 999,
    dayRadius: 18,
    headFont: "InstrumentSerif_400Regular",
    headWeight: "400",
    bodyFont: "Manrope_400Regular",
    bodyBoldFont: "Manrope_700Bold",
  },
};

export type Theme = {
  appTheme: AppTheme;
  mode: ThemeMode;
  scheme: Scheme;
  colors: Colors;
  shape: Shape;
};

export function resolveTheme(
  appTheme: AppTheme,
  mode: ThemeMode,
  systemScheme: Scheme,
): Theme {
  const scheme = mode === "system" ? systemScheme : mode;
  return {
    appTheme,
    mode,
    scheme,
    colors:
      Platform.OS === "android" && appTheme === "classic"
        ? ANDROID_CLASSIC[scheme]
        : withExtras(PALETTES[appTheme][scheme], scheme),
    shape:
      Platform.OS === "android" && appTheme === "classic"
        ? { ...SHAPES.classic, cardRadius: 16, controlRadius: 24 }
        : SHAPES[appTheme],
  };
}

/** API values to app values. Unknown or null falls back to the API's defaults. */
export function toAppTheme(value: unknown): AppTheme {
  return value === "calm" || value === "field" ? value : "classic";
}

export function toThemeMode(value: unknown): ThemeMode {
  return value === "light" || value === "dark" ? value : "system";
}
