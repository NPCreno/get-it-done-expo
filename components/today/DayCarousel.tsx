import { useCallback, useEffect, useMemo, useRef } from "react";
import { FlatList, Pressable, View, useWindowDimensions } from "react-native";
import * as Haptics from "expo-haptics";
import { AppText } from "@/components/ui";
import { addDays, dayKey, sameDay, startOfDay, weekdayShort } from "@/lib/dates";
import { useTheme } from "@/theme/ThemeProvider";

const PILL_W = 58;
const PILL_H = 66;
const GAP = 8;
const ITEM = PILL_W + GAP;
/** Days before and after today. */
const SPAN = 60;

/**
 * Day strip: today centred on open, swipe for other days, tapping a day
 * centres it. The selected day gets the accent fill; today is labelled "Today".
 */
export function DayCarousel({
  selected,
  onSelect,
}: {
  selected: Date;
  onSelect: (d: Date) => void;
}) {
  const { colors, shape } = useTheme();
  const { width } = useWindowDimensions();
  const list = useRef<FlatList<Date>>(null);
  const today = startOfDay(new Date());
  const todayKey = dayKey(today);

  const days = useMemo(() => {
    const base = startOfDay(new Date());
    return Array.from({ length: SPAN * 2 + 1 }, (_, i) => addDays(base, i - SPAN));
    // Rebuild when the date rolls over.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [todayKey]);

  const indexOf = useCallback(
    (d: Date) => days.findIndex((x) => sameDay(x, d)),
    [days],
  );

  const sidePad = Math.max(0, (width - PILL_W) / 2);

  const centre = useCallback(
    (d: Date, animated: boolean) => {
      const i = indexOf(d);
      if (i < 0) return;
      list.current?.scrollToOffset({ offset: i * ITEM, animated });
    },
    [indexOf],
  );

  // Centre the chosen day (today on open, without animation).
  const first = useRef(true);
  useEffect(() => {
    centre(selected, !first.current);
    first.current = false;
  }, [selected, centre]);

  return (
    <FlatList
      ref={list}
      data={days}
      horizontal
      showsHorizontalScrollIndicator={false}
      keyExtractor={dayKey}
      contentOffset={{ x: SPAN * ITEM, y: 0 }}
      getItemLayout={(_, i) => ({ length: ITEM, offset: sidePad + i * ITEM, index: i })}
      contentContainerStyle={{ paddingHorizontal: sidePad }}
      snapToInterval={ITEM}
      decelerationRate="fast"
      accessibilityLabel="Days"
      renderItem={({ item }) => {
        const isSel = sameDay(item, selected);
        const isToday = sameDay(item, today);
        const fg = isSel ? colors.onAccent : isToday ? colors.accentText : colors.text;
        return (
          <View style={{ width: ITEM, alignItems: "flex-start" }}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: isSel }}
              accessibilityLabel={`${isToday ? "Today, " : ""}${item.toDateString()}`}
              onPress={() => {
                void Haptics.selectionAsync();
                onSelect(item);
              }}
              style={{
                width: PILL_W,
                height: PILL_H,
                borderRadius: shape.dayRadius,
                alignItems: "center",
                justifyContent: "center",
                gap: 2,
                backgroundColor: isSel ? colors.accent : colors.raised,
                borderWidth: 1,
                borderColor: isSel ? colors.accent : isToday ? colors.accentText : colors.border,
              }}
            >
              <AppText size={12} bold={isToday} style={{ color: isSel ? colors.onAccent : colors.textMuted }}>
                {isToday ? "Today" : weekdayShort(item)}
              </AppText>
              <AppText size={20} bold style={{ color: fg }}>
                {item.getDate()}
              </AppText>
            </Pressable>
          </View>
        );
      }}
    />
  );
}
