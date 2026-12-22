import { useState } from "react";
import { Platform, Pressable, ScrollView, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Feather from "@expo/vector-icons/Feather";
import * as Haptics from "expo-haptics";
import { router, useLocalSearchParams } from "expo-router";
import { AppText, Field } from "@/components/ui";
import { SheetHeader, SheetPrimary } from "@/components/Sheet";
import { errorMessage } from "@/lib/api/errors";
import { PROJECT_COLORS } from "@/lib/projectColors";
import { useJustAdded } from "@/lib/justAdded";
import { useCreateProject } from "@/lib/queries";
import { useTheme } from "@/theme/ThemeProvider";

const android = Platform.OS === "android";
/** Projects tab remembers the open board under this key. */
const BOARD_KEY = "gid.board";

/** New project: title and colour, same fields the web asks for first. */
export default function NewProjectSheet() {
  const { colors } = useTheme();
  const create = useCreateProject();
  /** Opened from the task editor: hand the project back instead of switching boards. */
  const { pick } = useLocalSearchParams<{ pick?: string }>();
  const [title, setTitle] = useState("");
  const [color, setColor] = useState<(typeof PROJECT_COLORS)[number]>(PROJECT_COLORS[0]);
  const [error, setError] = useState<string | null>(null);
  const trimmed = title.trim();
  const valid = trimmed.length >= 2 && trimmed.length <= 100;

  const submit = () => {
    if (!valid) {
      setError("Give the project a name of 2 to 100 characters.");
      return;
    }
    setError(null);
    create.mutate(
      { title: trimmed, color: color.color, colorLabel: color.name },
      {
        onSuccess: (p) => {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          if (p?.project_id && pick) useJustAdded.getState().offerProject(p.project_id);
          else if (p?.project_id) void AsyncStorage.setItem(BOARD_KEY, p.project_id);
          router.back();
        },
        onError: (e) => setError(errorMessage(e)),
      },
    );
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.sheet }}
      contentContainerStyle={{ padding: android ? 20 : 16, paddingTop: android ? 12 : 16, gap: 16 }}
      keyboardShouldPersistTaps="handled"
    >
      <SheetHeader
        title="New project"
        action={create.isPending ? "Adding…" : "Add"}
        onAction={submit}
        actionDisabled={!valid || create.isPending}
      />
      <Field
        label="Name"
        autoFocus
        value={title}
        onChangeText={setTitle}
        placeholder="Home, work, a trip…"
        returnKeyType="done"
        onSubmitEditing={submit}
        maxLength={100}
        error={error}
      />
      <View style={{ gap: 8 }}>
        <AppText size={13} tone="muted" bold>
          Colour
        </AppText>
        <View accessibilityRole="radiogroup" style={{ flexDirection: "row", flexWrap: "wrap" }}>
          {PROJECT_COLORS.map((c) => {
            const on = c.name === color.name;
            return (
              <Pressable
                key={c.name}
                accessibilityRole="radio"
                accessibilityLabel={c.name}
                accessibilityState={{ checked: on }}
                onPress={() => setColor(c)}
                style={{ width: 48, height: 48, alignItems: "center", justifyContent: "center" }}
              >
                <View
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 18,
                    backgroundColor: c.color,
                    borderWidth: on ? 2 : 1,
                    borderColor: on ? colors.text : colors.border,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {on ? <Feather name="check" size={18} color="#1C1B19" /> : null}
                </View>
              </Pressable>
            );
          })}
        </View>
        <AppText size={13} tone="muted">
          {color.name}. Add a description and due date on the web.
        </AppText>
      </View>
      <SheetPrimary label="Add project" onPress={submit} loading={create.isPending} disabled={!valid} />
    </ScrollView>
  );
}
