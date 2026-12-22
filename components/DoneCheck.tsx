import { useEffect, useRef } from "react";
import { Pressable } from "react-native";
import * as Haptics from "expo-haptics";
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, G, Path } from "react-native-svg";
import { useTheme } from "@/theme/ThemeProvider";

/*
 * The done check, UX-09 direction C "Ripple", ported from the web
 * (get-it-done-FE components/ui/DoneCheck.tsx + globals.css .gid-check).
 * 360 ms when checking: 0-150 the ring sweeps round in the done colour (grey
 * ring dims to half), 150-220 the fill scales in, 200-340 the tick draws,
 * 210-360 a ripple grows 1 to 1.9x and fades from .7. Unchecking sweeps back
 * in 150 ms, fill and tick fade in 100 ms, no ripple. A tap while it plays is
 * ignored. Reduced motion: a 100 ms crossfade. Mobile adds haptics (left out
 * of the web): a light tap when checking starts and a success buzz as the
 * tick lands; a selection tick when unchecking.
 * Colours: Classic fills amber (accent / onAccent); Calm and Field use their
 * completed green with its own tick colour.
 */

const BOX = 44;
const C = BOX / 2;
const R = 15;
const RING = 2.5;
const CIRC = 2 * Math.PI * R;
const TICK = "M15.2 22.3 L20.5 27.4 L29.5 17.2";
/** Length of TICK (5.3,5.1 then 9,-10.2), rounded up. */
const TICK_LEN = 21;

const ACircle = Animated.createAnimatedComponent(Circle);
const APath = Animated.createAnimatedComponent(Path);
const AG = Animated.createAnimatedComponent(G);

const ON_COMPLETED = { light: "#FFFFFF", dark: { classic: "#111317", calm: "#141311", field: "#0F1512" } } as const;

export function DoneCheck({
  done,
  title,
  onToggle,
  disabled,
}: {
  done: boolean;
  /** Named "Mark <title> done" in both states (same as the web). */
  title: string;
  onToggle: () => void;
  disabled?: boolean;
}) {
  const { colors, appTheme, scheme } = useTheme();
  const reduce = useReducedMotion();
  const fillColor = appTheme === "classic" ? colors.accent : colors.completed;
  const tickColor =
    appTheme === "classic" ? colors.onAccent : scheme === "light" ? ON_COMPLETED.light : ON_COMPLETED.dark[appTheme];

  // 0 = off, 1 = on, for each part.
  const sweep = useSharedValue(done ? 1 : 0);
  const fill = useSharedValue(done ? 1 : 0);
  const tick = useSharedValue(done ? 1 : 0);
  const ripple = useSharedValue(0);
  const dim = useSharedValue(0);
  const onOpacity = useSharedValue(1);
  const press = useSharedValue(1);
  const busy = useRef(false);
  const playing = useRef<"checking" | "unchecking" | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Follow `done` when it changes without our tap (refetch, another screen): no motion.
  useEffect(() => {
    if (playing.current) return;
    const v = done ? 1 : 0;
    sweep.value = v;
    fill.value = v;
    tick.value = v;
    ripple.value = 0;
    dim.value = 0;
    onOpacity.value = 1;
  }, [done, sweep, fill, tick, ripple, dim, onOpacity]);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const play = (next: "checking" | "unchecking") => {
    playing.current = next;
    busy.current = true;
    const total = reduce ? 100 : next === "checking" ? 360 : 150;
    if (reduce) {
      // Crossfade to the end state.
      const v = next === "checking" ? 1 : 0;
      onOpacity.value = next === "checking" ? 0 : 1;
      sweep.value = 1;
      fill.value = 1;
      tick.value = 1;
      onOpacity.value = withTiming(v, { duration: 100, easing: Easing.linear });
      timer.current = setTimeout(() => {
        sweep.value = v;
        fill.value = v;
        tick.value = v;
        onOpacity.value = 1;
        busy.current = false;
        playing.current = null;
      }, total);
      return;
    }
    if (next === "checking") {
      dim.value = 1;
      sweep.value = 0;
      fill.value = 0;
      tick.value = 0;
      ripple.value = 0;
      sweep.value = withTiming(1, { duration: 150, easing: Easing.inOut(Easing.ease) });
      fill.value = withDelay(150, withTiming(1, { duration: 70, easing: Easing.bezier(0.2, 0.8, 0.2, 1) }));
      tick.value = withDelay(200, withTiming(1, { duration: 140, easing: Easing.out(Easing.ease) }));
      ripple.value = withDelay(210, withTiming(1, { duration: 150, easing: Easing.out(Easing.ease) }));
      setTimeout(() => void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success), 200);
    } else {
      sweep.value = withTiming(0, { duration: 150, easing: Easing.in(Easing.ease) });
      onOpacity.value = withTiming(0, { duration: 100, easing: Easing.out(Easing.ease) });
    }
    timer.current = setTimeout(() => {
      const v = next === "checking" ? 1 : 0;
      sweep.value = v;
      fill.value = v;
      tick.value = v;
      ripple.value = 0;
      dim.value = 0;
      onOpacity.value = 1;
      busy.current = false;
      playing.current = null;
    }, total);
  };

  const ringProps = useAnimatedProps(() => ({
    opacity: 1 - dim.value * 0.5,
  }));
  const sweepProps = useAnimatedProps(() => ({ strokeDashoffset: CIRC * (1 - sweep.value) }));
  const fillProps = useAnimatedProps(() => ({ r: R * fill.value }));
  const tickProps = useAnimatedProps(() => ({ strokeDashoffset: TICK_LEN * (1 - tick.value) }));
  const rippleProps = useAnimatedProps(() => ({
    r: R * (1 + 0.9 * ripple.value),
    opacity: ripple.value > 0 && ripple.value < 1 ? 0.7 * (1 - ripple.value) : 0,
  }));
  const onProps = useAnimatedProps(() => ({ opacity: onOpacity.value }));
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: press.value }] }));

  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: done, disabled: !!disabled }}
      accessibilityLabel={`Mark ${title} done`}
      disabled={disabled}
      onPressIn={() => {
        if (!reduce) press.value = withTiming(0.9, { duration: 80 });
      }}
      onPressOut={() => {
        press.value = withTiming(1, { duration: 80 });
      }}
      onPress={() => {
        if (busy.current) return; // a tap while it plays is ignored (no double toggle)
        const next = done ? "unchecking" : "checking";
        if (next === "checking") void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        else void Haptics.selectionAsync();
        play(next);
        onToggle();
      }}
      style={{ width: BOX, height: BOX, opacity: disabled ? 0.45 : 1 }}
    >
      <Animated.View style={popStyle}>
        <Svg width={BOX} height={BOX} viewBox={`0 0 ${BOX} ${BOX}`} style={{ overflow: "visible" }}>
          <ACircle animatedProps={rippleProps} cx={C} cy={C} fill="none" stroke={fillColor} strokeWidth={2} />
          <ACircle
            animatedProps={ringProps}
            cx={C}
            cy={C}
            r={R}
            fill="none"
            stroke={done && !playing.current ? fillColor : colors.textMuted}
            strokeWidth={RING}
          />
          <AG animatedProps={onProps}>
            <ACircle
              animatedProps={sweepProps}
              cx={C}
              cy={C}
              r={R}
              fill="none"
              stroke={fillColor}
              strokeWidth={RING}
              strokeDasharray={`${CIRC} ${CIRC}`}
              rotation={-90}
              originX={C}
              originY={C}
            />
            <ACircle animatedProps={fillProps} cx={C} cy={C} fill={fillColor} />
            <APath
              animatedProps={tickProps}
              d={TICK}
              fill="none"
              stroke={tickColor}
              strokeWidth={3}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={`${TICK_LEN} ${TICK_LEN}`}
            />
          </AG>
        </Svg>
      </Animated.View>
    </Pressable>
  );
}

/** A repeating task not due today: the same ring, dashed and muted, not pressable. */
export function NotDueCheck({ title }: { title: string }) {
  const { colors } = useTheme();
  return (
    <Svg
      width={BOX}
      height={BOX}
      viewBox={`0 0 ${BOX} ${BOX}`}
      accessible
      accessibilityLabel={`${title}: not due today`}
      style={{ opacity: 0.6 }}
    >
      <Circle cx={C} cy={C} r={R} fill="none" stroke={colors.textMuted} strokeWidth={RING} strokeDasharray="4 3" />
    </Svg>
  );
}
