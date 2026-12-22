import { Text, View } from "react-native";
import * as Haptics from "expo-haptics";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { runOnJS, useSharedValue } from "react-native-reanimated";
import { AppText } from "@/components/ui";
import { clock, KIND_LABEL, type FaceProps } from "@/components/timer/shared";
import { TomatoSvg } from "@/components/timer/TomatoSvg";
import { useTheme } from "@/theme/ThemeProvider";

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
  onWind,
}: FaceProps & {
  /** Set while the timer isn't running: dragging the tomato sets the minutes. */
  onWind?: (minutes: number) => void;
}) {
  const { colors } = useTheme();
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
          <TomatoSvg kind={kind} minutes={left / 60} size={SIZE} reduce={reduce} />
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
