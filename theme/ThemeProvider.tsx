import { createContext, useContext, useMemo, type PropsWithChildren } from "react";
import { useColorScheme } from "react-native";
import { useSession } from "@/lib/auth/session";
import { resolveTheme, type Theme } from "@/theme/tokens";

const ThemeContext = createContext<Theme | null>(null);

export function ThemeProvider({ children }: PropsWithChildren) {
  const system = useColorScheme() === "dark" ? "dark" : "light";
  const appearance = useSession((s) => s.appearance);
  const theme = useMemo(
    () => resolveTheme(appearance.appTheme, appearance.mode, system),
    [appearance.appTheme, appearance.mode, system],
  );
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  const theme = useContext(ThemeContext);
  if (!theme) throw new Error("useTheme needs ThemeProvider");
  return theme;
}
