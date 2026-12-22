import { ScrollView } from "react-native";
import { AppText, Card } from "@/components/ui";
import { useTheme } from "@/theme/ThemeProvider";

/** Stand-in for screens built in a later checkpoint. */
export function ComingSoon({ what }: { what: string }) {
  const { colors } = useTheme();
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: colors.surface }}
      contentContainerStyle={{ padding: 16 }}
    >
      <Card style={{ gap: 6 }}>
        <AppText bold>Coming next</AppText>
        <AppText tone="muted">{what}</AppText>
      </Card>
    </ScrollView>
  );
}
