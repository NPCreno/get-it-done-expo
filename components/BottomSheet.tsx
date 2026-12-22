import { useEffect, useImperativeHandle, useRef, useState, type ReactNode, type Ref } from "react";
import {
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/theme/ThemeProvider";

/*
 * The task editor's sheet. It hugs its content above the keyboard, and the same
 * sheet can grow to full height. Drawn here rather than with the navigator's
 * form sheet because that one can't ask "Discard changes?" on a swipe down on
 * Android, nor grow from content height with the keyboard up.
 */

export type SheetHandle = {
  /** Slides away, then runs `then`. */
  close: (then?: () => void) => void;
  /** Grows to full height (calls onExpand). */
  expand: () => void;
};

const android = Platform.OS === "android";
const OPEN_MS = 260;
const CLOSE_MS = 200;
const REDUCED_MS = 120;

export function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(() => Keyboard.isVisible());
  useEffect(() => {
    const a = Keyboard.addListener(android ? "keyboardDidShow" : "keyboardWillShow", () => setOpen(true));
    const b = Keyboard.addListener(android ? "keyboardDidHide" : "keyboardWillHide", () => setOpen(false));
    return () => {
      a.remove();
      b.remove();
    };
  }, []);
  return open;
}

export function BottomSheet({
  ref,
  label,
  children,
  header,
  onClosed,
  confirmClose,
  expanded = false,
  onExpand,
}: {
  ref?: Ref<SheetHandle>;
  /** Read by screen readers when the sheet opens. */
  label: string;
  children: ReactNode;
  /** Stays on top; dragging it moves the sheet. */
  header?: ReactNode;
  onClosed: () => void;
  /** Called on swipe down, backdrop and Back. Return false to stay open. */
  confirmClose?: () => boolean;
  /** Full height. While false the whole sheet can be dragged. */
  expanded?: boolean;
  onExpand?: () => void;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const keyboard = useKeyboardOpen();
  const { height: winH } = useWindowDimensions();
  const y = useSharedValue(reduce ? 32 : winH);
  const shown = useSharedValue(0);
  const maxH = useSharedValue(winH);
  const height = useSharedValue(0);
  const closing = useSharedValue(false);

  useEffect(() => {
    y.set(withTiming(0, { duration: reduce ? REDUCED_MS : OPEN_MS, easing: Easing.out(Easing.cubic) }));
    shown.set(withTiming(1, { duration: reduce ? REDUCED_MS : OPEN_MS }));
  }, [reduce, y, shown]);

  useEffect(() => {
    if (expanded) maxH.set(withTiming(winH, { duration: reduce ? 0 : OPEN_MS, easing: Easing.out(Easing.cubic) }));
  }, [expanded, maxH, reduce, winH]);

  const close = (then?: () => void) => {
    if (closing.get()) return;
    closing.set(true);
    Keyboard.dismiss();
    const ms = reduce ? REDUCED_MS : CLOSE_MS;
    y.set(withTiming(reduce ? 32 : winH, { duration: ms, easing: Easing.in(Easing.cubic) }));
    shown.set(withTiming(0, { duration: ms }));
    setTimeout(() => {
      onClosed();
      then?.();
    }, ms);
  };
  const requestClose = () => {
    if (confirmClose && !confirmClose()) {
      y.set(withTiming(0, { duration: 160 }));
      return;
    }
    close();
  };
  const expand = () => {
    if (expanded || !onExpand) return;
    maxH.set(height.get() || winH);
    onExpand();
  };
  useImperativeHandle(ref, () => ({ close, expand }));

  // Android Back: the sheet opened last gets it first.
  const back = useRef(requestClose);
  useEffect(() => {
    back.current = requestClose;
  });
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      back.current();
      return true;
    });
    return () => sub.remove();
  }, []);

  const canExpand = !!onExpand && !expanded;
  const makePan = () =>
    Gesture.Pan()
      .activeOffsetY([-12, 12])
      .failOffsetX([-24, 24])
      .onUpdate((e) => {
        y.set(e.translationY > 0 ? e.translationY : canExpand ? e.translationY * 0.25 : 0);
      })
      .onEnd((e) => {
        if (canExpand && (e.translationY < -40 || e.velocityY < -700)) {
          y.set(withTiming(0, { duration: 160 }));
          runOnJS(expand)();
        } else if (e.translationY > 110 || (e.translationY > 24 && e.velocityY > 900)) {
          runOnJS(requestClose)();
        } else {
          y.set(withTiming(0, { duration: 160 }));
        }
      });

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: y.get() }],
    opacity: reduce ? shown.get() : 1,
    maxHeight: maxH.get(),
  }));
  const backdropStyle = useAnimatedStyle(() => ({ opacity: shown.get() }));

  const top = (
    <View>
      <View style={styles.grabberBand}>
        <View style={[styles.grabber, { backgroundColor: colors.empty }]} />
      </View>
      {header}
    </View>
  );
  const pad = { paddingBottom: (keyboard ? 0 : insets.bottom) + 12 };

  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal onAccessibilityEscape={requestClose}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(0,0,0,0.5)" }, backdropStyle]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={requestClose} style={{ flex: 1 }} />
      </Animated.View>
      <KeyboardAvoidingView
        behavior="padding"
        pointerEvents="box-none"
        style={{ flex: 1, justifyContent: "flex-end", paddingTop: insets.top + 8 }}
      >
        <Animated.View
          accessibilityLabel={label}
          onLayout={(e) => {
            height.set(e.nativeEvent.layout.height);
          }}
          style={[
            styles.sheet,
            { backgroundColor: colors.sheet },
            expanded ? { flex: 1 } : { flexShrink: 1 },
            sheetStyle,
          ]}
        >
          {/* Covers the gap when the sheet is pulled up a little. */}
          <View style={[styles.under, { backgroundColor: colors.sheet }]} />
          {expanded ? (
            <>
              <GestureDetector gesture={makePan()}>{top}</GestureDetector>
              <View style={[{ flex: 1 }, pad]}>{children}</View>
            </>
          ) : (
            <GestureDetector gesture={makePan()}>
              <View style={[{ flexShrink: 1 }, pad]}>
                {top}
                {children}
              </View>
            </GestureDetector>
          )}
        </Animated.View>
      </KeyboardAvoidingView>
    </View>
  );
}

const RADIUS = android ? 28 : 24;
const styles = StyleSheet.create({
  sheet: { borderTopLeftRadius: RADIUS, borderTopRightRadius: RADIUS },
  under: { position: "absolute", left: 0, right: 0, bottom: -120, height: 121 },
  grabberBand: { height: 24, alignItems: "center", justifyContent: "center" },
  grabber: { width: 32, height: 4, borderRadius: 2 },
});
