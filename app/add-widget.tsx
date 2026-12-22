import { Platform, Pressable, ScrollView, View } from "react-native";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { AppText, Button } from "@/components/ui";
import { SheetHeader } from "@/components/Sheet";
import { WIDGETS, useWidgetLayout, type WidgetId } from "@/components/today/registry";
import { useTheme } from "@/theme/ThemeProvider";

const android = Platform.OS === "android";

/** Add widget: native sheet listing the widgets not on Today yet. */
export default function AddWidgetSheet() {
  const { colors, shape } = useTheme();
  const slots = useWidgetLayout((s) => s.slots);
  const add = useWidgetLayout((s) => s.add);
  const missing = (Object.keys(WIDGETS) as WidgetId[]).filter((id) => !slots.some((s) => s.id === id));

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.sheet }}
      contentContainerStyle={{ padding: android ? 20 : 16, paddingTop: android ? 12 : 16, gap: 12 }}
    >
      {android ? (
        <SheetHeader title="Add widget" />
      ) : (
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", minHeight: 44 }}>
          <AppText bold size={17} accessibilityRole="header">
            Add widget
          </AppText>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" hitSlop={12} onPress={() => router.back()}>
            <AppText tone="accent" size={17}>
              Done
            </AppText>
          </Pressable>
        </View>
      )}
      {missing.length === 0 ? (
        <AppText tone="muted">Every widget is on your Today page.</AppText>
      ) : (
        missing.map((id) => {
          const w = WIDGETS[id];
          return (
            <View
              key={id}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                padding: 16,
                borderRadius: shape.cardRadius,
                backgroundColor: colors.raised,
                borderWidth: 1,
                borderColor: colors.border,
              }}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <AppText bold>{w.name}</AppText>
                  {w.pro ? (
                    <View style={{ backgroundColor: colors.soft, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 1 }}>
                      <AppText size={10} bold tone="accent">
                        PRO
                      </AppText>
                    </View>
                  ) : null}
                </View>
                <AppText size={13} tone="muted">
                  {w.about}
                </AppText>
                <AppText size={12} tone="muted">
                  {w.sizes.map((s) => (s === "small" ? "Small" : "Wide")).join(" or ")}
                </AppText>
              </View>
              <Button
                label="Add"
                size="sm"
                accessibilityLabel={`Add ${w.name}`}
                onPress={() => {
                  void Haptics.selectionAsync();
                  add(id);
                }}
              />
            </View>
          );
        })
      )}
      <AppText size={12} tone="muted">
        Pro widgets are free for everyone while Get It Done is free.
      </AppText>
    </ScrollView>
  );
}
