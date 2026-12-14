import { ScrollView, View } from "react-native";
import { AppText, Card, Heading } from "@/components/ui";
import { useTheme } from "@/theme/ThemeProvider";

/** Release notes for the app. Newest first. */
const RELEASES: { version: string; date: string; items: string[] }[] = [
  {
    version: "1.0.0",
    date: "December 2026",
    items: [
      "Today: a day strip with today in the middle, and widgets for your streak, tasks, trend, projects, wins, a board and a note.",
      "Edit widgets: reorder, remove, Small or Wide, and add the month calendar.",
      "Tasks: late, today, upcoming and no-date lists. Swipe for Done or Delete.",
      "New task from the + button (iPhone) or the round button (Android).",
      "Projects: one board at a time with a picker under the title.",
      "Focus timer that keeps going when the app is closed, with a notification at the end.",
      "Themes from the web: Classic, Calm and Field notes, in light or dark.",
    ],
  },
];

export default function WhatsNew() {
  const { colors } = useTheme();
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: colors.surface }}
      contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 120 }}
    >
      {RELEASES.map((r) => (
        <Card key={r.version} style={{ gap: 10 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
            <Heading size={22}>Version {r.version}</Heading>
            <AppText size={12} tone="muted">
              {r.date}
            </AppText>
          </View>
          {r.items.map((it) => (
            <View key={it} style={{ flexDirection: "row", gap: 8 }}>
              <AppText tone="accent">•</AppText>
              <AppText style={{ flex: 1 }}>{it}</AppText>
            </View>
          ))}
        </Card>
      ))}
    </ScrollView>
  );
}
