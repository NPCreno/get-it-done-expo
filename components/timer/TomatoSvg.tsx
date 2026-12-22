import { useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Line, LinearGradient, Path, RadialGradient, Stop, Text as SvgText } from "react-native-svg";
import { useCountTo } from "@/components/timer/shared";
import type { TimerKind } from "@/lib/focus";
import { useTheme } from "@/theme/ThemeProvider";

/** Light, middle and shadow of the skin: red for focus, green for short, golden for long. */
export const SKIN: Record<TimerKind, [string, string, string]> = {
  focus: ["#F07A5C", "#D8432F", "#8E2414"],
  shortBreak: ["#8BC46A", "#5E9E3A", "#2F5A1B"],
  longBreak: ["#F5C85A", "#E3A21A", "#8A5A07"],
};

const BAND = "M20.4 88.332 A64.6 21.964 0 0 0 149.6 88.332 L149.6 116.756 A64.6 21.964 0 0 1 20.4 116.756 Z";
const LEAF =
  "M85 34.068 q-27.132 -3.876 -38.76 6.46 q23.256 1.292 31.008 -2.584 q-7.752 14.212 1.292 23.256 q5.168 -12.92 11.628 -16.796 q15.504 7.752 29.716 5.168 q-7.752 -14.212 -34.884 -15.504z";

function Skin({ kind, size }: { kind: TimerKind; size: number }) {
  const [a, b, c] = SKIN[kind];
  return (
    <Svg width={size} height={size} viewBox="0 0 170 170">
      <Defs>
        <RadialGradient id={`skin-${kind}`} cx="38%" cy="32%" r="75%">
          <Stop offset="0" stopColor={a} />
          <Stop offset="0.55" stopColor={b} />
          <Stop offset="1" stopColor={c} />
        </RadialGradient>
      </Defs>
      <Circle cx={85} cy={93.5} r={64.6} fill={`url(#skin-${kind})`} />
    </Svg>
  );
}

/** The minute marks that face you when `minutes` is at the pointer. */
function marks(minutes: number) {
  const out = [];
  for (let m = 0; m < 60; m++) {
    const d = ((((m - minutes + 30) % 60) + 60) % 60) - 30;
    if (Math.abs(d) > 14) continue;
    const a = (d * Math.PI) / 30;
    const cos = Math.cos(a);
    const major = m % 5 === 0;
    const x = 85 + 63 * Math.sin(a);
    const y = 90.3 + 22 * cos;
    out.push({ m, x, y, y2: y + (major ? 9 : 5) * cos, major, o: 0.4 + 0.6 * cos, size: 10.9 * cos, ty: 90.3 + 42.7 * cos });
  }
  return out;
}

/**
 * The kitchen-timer tomato drawn in SVG. Shown while the 3D one loads, and in
 * its place with Reduce Motion, on slower phones, or when 3D can't start.
 */
export function TomatoSvg({ kind, minutes, size, reduce }: { kind: TimerKind; minutes: number; size: number; reduce: boolean }) {
  const { scheme } = useTheme();
  // Reduce Motion: the band steps once a minute.
  const shown = useCountTo((reduce ? Math.ceil(minutes) : minutes) * 60, reduce ? 0 : 450) / 60;
  const [skins, setSkins] = useState<{ under: TimerKind; top: TimerKind }>({ under: kind, top: kind });
  if (skins.top !== kind) setSkins({ under: skins.top, top: kind });

  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 170 170" style={StyleSheet.absoluteFill}>
        <Ellipse cx={85} cy={156.8} rx={51.7} ry={7.75} fill="#000" opacity={0.16} />
      </Svg>
      <View style={StyleSheet.absoluteFill}>
        <Skin kind={skins.under} size={size} />
      </View>
      {skins.top !== skins.under ? (
        <Animated.View key={skins.top} entering={reduce ? undefined : FadeIn.duration(300)} style={StyleSheet.absoluteFill}>
          <Skin kind={skins.top} size={size} />
        </Animated.View>
      ) : null}
      <Svg width={size} height={size} viewBox="0 0 170 170" style={StyleSheet.absoluteFill}>
        <Defs>
          <ClipPath id="body">
            <Circle cx={85} cy={93.5} r={64.6} />
          </ClipPath>
          <LinearGradient id="band" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#E9E1D4" />
            <Stop offset="0.5" stopColor="#FFF8EE" />
            <Stop offset="1" stopColor="#D9CFBF" />
          </LinearGradient>
          <RadialGradient id="shine" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#FFF" stopOpacity={0.75} />
            <Stop offset="1" stopColor="#FFF" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <G clipPath="url(#body)">
          <Path d={BAND} fill="url(#band)" />
          {marks(shown).map((t) => (
            <G key={t.m} opacity={t.o}>
              <Line x1={t.x} x2={t.x} y1={t.y} y2={t.y2} stroke="#2B2B2B" strokeWidth={t.major ? 2 : 1.3} />
              {t.major ? (
                <SvgText x={t.x} y={t.ty} textAnchor="middle" fontSize={t.size} fontFamily="Lato_900Black" fill="#2B2B2B">
                  {t.m}
                </SvgText>
              ) : null}
            </G>
          ))}
        </G>
        <Ellipse cx={60.45} cy={64.43} rx={18.1} ry={11} fill="url(#shine)" transform="rotate(-28 60.45 64.43)" />
        <Path d={LEAF} fill="#3E7A2A" stroke="#22471A" strokeWidth={1.2} strokeLinejoin="round" />
        <Path d="M85 32.13 q1.292 -10.336 7.752 -15.504" fill="none" stroke="#2F5A1B" strokeWidth={4.5} strokeLinecap="round" />
        <Path d="M79 150.72 l6 -9 l6 9 z" fill={scheme === "dark" ? "#FFF" : "#333"} />
      </Svg>
    </View>
  );
}
