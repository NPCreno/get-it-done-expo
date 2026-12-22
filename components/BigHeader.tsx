import { useCallback, useRef, useState, type ReactNode } from "react";
import { View, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { AppText, Heading } from "@/components/ui";
import { useTheme } from "@/theme/ThemeProvider";

/** Design B, Android: big title until this much scroll, then the 56 dp bar. */
const COLLAPSE_AT = 44;
/** Extended FAB collapses after 24 dp of scroll down, expands on scroll up. */
const FAB_DELTA = 24;

/**
 * Scroll state for the Android tab screens: `collapsed` swaps the big title
 * for the 56 dp bar; `extended` drives the extended FAB.
 */
export function useHeaderScroll() {
  const [collapsed, setCollapsed] = useState(false);
  const [extended, setExtended] = useState(true);
  const anchor = useRef(0);
  const last = useRef(0);
  const dir = useRef<"down" | "up">("down");
  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = e.nativeEvent.contentOffset.y;
    setCollapsed(y > COLLAPSE_AT);
    const d = y > last.current ? "down" : y < last.current ? "up" : dir.current;
    // Direction changed: measure the next 24 dp from where it turned.
    if (d !== dir.current) {
      dir.current = d;
      anchor.current = last.current;
    }
    if (y <= 0) setExtended(true);
    else if (d === "down" && y - anchor.current > FAB_DELTA) setExtended(false);
    else if (d === "up" && anchor.current - y > FAB_DELTA) setExtended(true);
    last.current = y;
  }, []);
  return { collapsed, extended, onScroll };
}

/** Big title in the scroll content: date (13) above Lato 900 30, actions on the right. */
export function BigTitle({ title, date, right }: { title: string; date?: string; right?: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        paddingTop: insets.top + 8,
        paddingLeft: 16,
        paddingRight: 8,
        paddingBottom: 12,
        flexDirection: "row",
        alignItems: "flex-end",
        justifyContent: "space-between",
        gap: 8,
      }}
    >
      <View style={{ flexShrink: 1 }}>
        {date ? (
          <AppText size={13} tone="muted">
            {date}
          </AppText>
        ) : null}
        <Heading size={30} style={{ lineHeight: 36 }}>
          {title}
        </Heading>
      </View>
      {right ? <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>{right}</View> : null}
    </View>
  );
}

/**
 * Fixed overlay above the scroll content: status-bar fill, the 56 dp bar
 * (Lato 900 20 + hairline) once collapsed, and the 16 dp fade under it.
 */
export function HeaderOverlay({
  title,
  collapsed,
  right,
}: {
  title: string;
  collapsed: boolean;
  right?: ReactNode;
}) {
  const { colors, shape } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={{ position: "absolute", top: 0, left: 0, right: 0 }}>
      <View style={{ height: insets.top, backgroundColor: colors.surface }} />
      {collapsed ? (
        <Animated.View
          entering={FadeIn.duration(120)}
          exiting={FadeOut.duration(120)}
          style={{
            height: 56,
            backgroundColor: colors.surface,
            borderBottomWidth: 1,
            borderBottomColor: colors.border,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            paddingLeft: 16,
            paddingRight: 4,
          }}
        >
          <AppText
            accessibilityRole="header"
            style={{ fontSize: 20, fontFamily: shape.headFont, color: colors.text }}
          >
            {title}
          </AppText>
          {right ? <View style={{ flexDirection: "row", alignItems: "center" }}>{right}</View> : null}
        </Animated.View>
      ) : null}
      <Svg height={16} width="100%" pointerEvents="none">
        <Defs>
          <LinearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors.surface} stopOpacity={1} />
            <Stop offset="1" stopColor={colors.surface} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="16" fill="url(#fade)" />
      </Svg>
    </View>
  );
}
