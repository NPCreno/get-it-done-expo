import { useEffect, useRef } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import Svg, { Circle, Path } from "react-native-svg";
import { AppText } from "@/components/ui";
import { clock, KIND_LABEL, useCountTo, type FaceProps } from "@/components/timer/shared";
import { useTheme } from "@/theme/ThemeProvider";

const f2 = (n: number) => n.toFixed(2);

/** Part of a 60-minute dial, clockwise from 12. */
function wedgePath(seconds: number, r: number): string {
  const f = Math.min(1, Math.max(0, seconds / 3600));
  if (f === 0) return "";
  if (f === 1) return `M100 ${100 - r}A${r} ${r} 0 1 1 100 ${100 + r}A${r} ${r} 0 1 1 100 ${100 - r}Z`;
  const a = f * 2 * Math.PI;
  return `M100 100L100 ${100 - r}A${r} ${r} 0 ${f > 0.5 ? 1 : 0} 1 ${f2(100 + r * Math.sin(a))} ${f2(100 - r * Math.cos(a))}Z`;
}

const ticks = (major: boolean) => {
  let d = "";
  for (let i = 0; i < 60; i++) {
    if ((i % 5 === 0) !== major) continue;
    const a = (i * Math.PI) / 30;
    const r = major ? 82 : 88;
    d += `M${f2(100 + r * Math.sin(a))} ${f2(100 - r * Math.cos(a))}L${f2(100 + 96 * Math.sin(a))} ${f2(100 - 96 * Math.cos(a))}`;
  }
  return d;
};
const MINOR = ticks(false);
const MAJOR = ticks(true);

/** 60-minute dial; the wedge is the time left. */
export function DialFace({ kind, left, total, paused, reduce }: FaceProps) {
  const { colors } = useTheme();
  const shown = useCountTo(left, reduce ? 0 : 300);
  return (
    <View style={{ alignItems: "center", gap: 12 }}>
      <View style={{ opacity: paused ? 0.45 : 1 }}>
        <Svg width={232} height={232} viewBox="0 0 200 200">
          <Path d={MINOR} stroke={colors.textMuted} strokeWidth={1.2} />
          <Path d={MAJOR} stroke={colors.text} strokeWidth={1.8} />
          <Path d={wedgePath(shown, 78)} fill={colors.accent} />
          <Circle cx={100} cy={100} r={8} fill={colors.text} />
        </Svg>
      </View>
      <AppText size={15} tone="muted" style={{ fontVariant: ["tabular-nums"] }}>
        {paused ? "Paused · " : ""}
        {clock(left)} · {KIND_LABEL[kind]} {total} min
      </AppText>
    </View>
  );
}

const CARD = { width: 220, height: 300 };

/** A card that fills up from the bottom as time passes. */
export function FillFace({ kind, left, total, paused, reduce }: FaceProps) {
  const { colors } = useTheme();
  const passed = 1 - Math.min(1, left / (total * 60));
  // Reduce Motion: a step every 10 seconds instead of a steady rise.
  const target = reduce ? Math.floor((passed * total * 60) / 10) / ((total * 60) / 10) : passed;
  const level = useSharedValue(target);
  const last = useRef(target);
  useEffect(() => {
    const jump = Math.abs(target - last.current) * total * 60 > 2;
    last.current = target;
    level.set(
      reduce ? target : withTiming(target, jump ? { duration: 300 } : { duration: 1000, easing: Easing.linear }),
    );
  }, [target, level, reduce, total]);
  const clip = useAnimatedStyle(() => ({ height: level.get() * CARD.height }));

  // Drawn twice, the second one clipped to the filled part, so the text always contrasts.
  const label = (color: string) => (
    <View style={{ position: "absolute", bottom: 24, width: CARD.width, alignItems: "center" }}>
      <Text style={[styles.digits, { fontSize: 52, lineHeight: 58, color }]}>{clock(left)}</Text>
      <AppText size={13} style={{ color }}>
        {paused ? "Paused" : `${KIND_LABEL[kind]} ${total} min`}
      </AppText>
    </View>
  );
  return (
    <View style={{ ...CARD, borderRadius: 24, overflow: "hidden", backgroundColor: colors.tone, borderWidth: 1, borderColor: colors.border }}>
      {label(colors.text)}
      <Animated.View
        style={[
          { position: "absolute", left: 0, right: 0, bottom: 0, overflow: "hidden", backgroundColor: paused ? colors.textMuted : colors.accent },
          clip,
        ]}
      >
        {label(paused ? colors.sheet : colors.onAccent)}
      </Animated.View>
    </View>
  );
}

/** Only the time, as large as it gets. */
export function DigitsFace({ kind, left, total, paused, reduce }: FaceProps) {
  const { colors } = useTheme();
  const shown = useCountTo(left, reduce ? 0 : 250);
  return (
    <View
      style={{ minWidth: 236, paddingHorizontal: 24, paddingTop: 16, paddingBottom: 20, borderRadius: 24, alignItems: "center", backgroundColor: colors.accent }}
    >
      <Text style={[styles.digits, { fontSize: 64, lineHeight: 72, color: colors.onAccent }]}>{clock(shown)}</Text>
      <AppText size={13} style={{ color: colors.onAccent }}>
        {paused ? "Paused · " : ""}of {clock(total * 60)} {KIND_LABEL[kind].toLowerCase()}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  digits: { fontFamily: "Lato_900Black", fontVariant: ["tabular-nums"] },
});
