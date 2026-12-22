import { Component, lazy, Suspense, useCallback, useEffect, useState, type ReactNode } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import * as Device from "expo-device";
import * as Haptics from "expo-haptics";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withSequence, withTiming } from "react-native-reanimated";
import { AppText } from "@/components/ui";
import { clock, KIND_LABEL, type FaceProps } from "@/components/timer/shared";
import { TomatoSvg } from "@/components/timer/TomatoSvg";
import { useTheme } from "@/theme/ThemeProvider";

const Tomato3D = lazy(() => import("@/components/timer/Tomato3D"));

/**
 * These phones get the drawn tomato: Android under ~3 GB of memory, iPhones from
 * before 2017. (Android's year class is only a guess that stops at 2016.)
 */
const LOW_END =
  Platform.OS === "ios"
    ? Device.deviceYearClass !== null && Device.deviceYearClass < 2017
    : Device.totalMemory !== null && Device.totalMemory < 2.7e9;

/** Anything 3D throws ends here, and the drawn tomato stays. */
class Guard extends Component<{ onFail: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onFail();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

const SIZE = 236;
/** Width of one minute at the front of the band, in dp. */
export const MINUTE_DP = (64.6 / 170) * SIZE * (Math.PI / 30);
const MAX_MIN = 60;

/** Kitchen-timer tomato: the pointer reads the minutes left. Drag it to wind the timer before starting. */
export function TomatoFace({
  kind,
  left,
  total,
  paused,
  reduce,
  running,
  done,
  onWind,
}: FaceProps & {
  running: boolean;
  /** Time is up: one squash and bounce. */
  done: boolean;
  /** Set while the timer isn't running: dragging the tomato sets the minutes. */
  onWind?: (minutes: number) => void;
}) {
  const { colors, scheme } = useTheme();
  const [failed, setFailed] = useState(LOW_END);
  const [ready, setReady] = useState(false);
  const onReady = useCallback(() => setReady(true), []);
  const onFail = useCallback(() => setFailed(true), []);
  const use3D = !reduce && !failed;
  const solid = use3D && ready;

  const squash = useSharedValue(0);
  const [wasDone, setWasDone] = useState(done);
  const [bounces, setBounces] = useState(0);
  if (wasDone !== done) {
    setWasDone(done);
    if (done) setBounces((n) => n + 1);
  }
  useEffect(() => {
    if (bounces === 0 || reduce) return;
    squash.set(
      withSequence(withTiming(1, { duration: 110 }), withTiming(-0.5, { duration: 140 }), withTiming(0, { duration: 170 })),
    );
  }, [bounces, reduce, squash]);
  const squashStyle = useAnimatedStyle(() => ({
    transform: [{ scaleX: 1 + 0.1 * squash.get() }, { scaleY: 1 - 0.16 * squash.get() }],
  }));
  const from = useSharedValue(total);
  const last = useSharedValue(total);
  const wind = (m: number) => {
    void Haptics.selectionAsync();
    onWind?.(m);
  };
  const makePan = () =>
    Gesture.Pan()
      .enabled(!!onWind)
      .activeOffsetX([-6, 6])
      .failOffsetY([-16, 16])
      .onStart(() => {
        from.set(total);
        last.set(total);
      })
      .onUpdate((e) => {
        // Dragging right turns the band right, which brings smaller numbers to the pointer.
        const m = Math.min(MAX_MIN, Math.max(1, Math.round(from.get() - e.translationX / MINUTE_DP)));
        if (m === last.get()) return;
        last.set(m);
        runOnJS(wind)(m);
      });

  return (
    <View style={{ alignItems: "center" }}>
      <GestureDetector gesture={makePan()}>
        {/* Offscreen: fade the tomato as one picture, not layer by layer. */}
        <View needsOffscreenAlphaCompositing style={{ opacity: paused ? 0.78 : 1 }}>
          <Animated.View style={[{ width: SIZE, height: SIZE, transformOrigin: "bottom" }, squashStyle]}>
            {solid ? null : <TomatoSvg kind={kind} minutes={left / 60} size={SIZE} reduce={reduce} />}
            {use3D ? (
              <View style={StyleSheet.absoluteFill}>
                <Guard onFail={onFail}>
                  <Suspense fallback={null}>
                    <Tomato3D
                      kind={kind}
                      minutes={left / 60}
                      running={running}
                      dark={scheme === "dark"}
                      size={SIZE}
                      onReady={onReady}
                      onFail={onFail}
                    />
                  </Suspense>
                </Guard>
              </View>
            ) : null}
          </Animated.View>
        </View>
      </GestureDetector>
      <Text style={{ fontFamily: "Lato_900Black", fontSize: 40, lineHeight: 46, color: colors.text, fontVariant: ["tabular-nums"] }}>
        {clock(left)}
      </Text>
      <AppText size={13} tone="muted">
        {paused ? "Paused · " : ""}
        {KIND_LABEL[kind]} {total} min
      </AppText>
    </View>
  );
}
