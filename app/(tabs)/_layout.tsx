import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { Icon, Label, NativeTabs, VectorIcon } from "expo-router/unstable-native-tabs";
import { Platform } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";

/**
 * Direction A, "Native four": Today, Tasks, Projects, Profile as stock native tabs.
 * iOS 26: Liquid Glass tab bar from the system (no background set). Older iOS: system blur.
 * Android: Material 3 navigation bar on the theme's raised colour.
 * Selected tab uses the theme's accent *text* colour (Classic light: dark amber #7F5601,
 * because amber on light glass is 1.9:1). Glass never carries the accent as a fill.
 */
export default function TabsLayout() {
  const { colors } = useTheme();
  const android = Platform.OS === "android";
  return (
    <NativeTabs
      tintColor={colors.accentText}
      iconColor={{ default: colors.textMuted, selected: colors.accentText }}
      labelStyle={{
        default: { color: colors.textMuted },
        selected: { color: colors.accentText },
      }}
      backgroundColor={android ? colors.raised : null}
      indicatorColor={android ? colors.accentSubtle : undefined}
      minimizeBehavior="onScrollDown"
    >
      <NativeTabs.Trigger name="today">
        <Label>Today</Label>
        <Icon
          sf={{ default: "sun.max", selected: "sun.max.fill" }}
          androidSrc={<VectorIcon family={MaterialIcons} name="today" />}
        />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="tasks">
        <Label>Tasks</Label>
        <Icon
          sf={{ default: "checklist", selected: "checklist" }}
          androidSrc={<VectorIcon family={MaterialIcons} name="checklist" />}
        />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="projects">
        <Label>Projects</Label>
        <Icon
          sf={{ default: "square.grid.2x2", selected: "square.grid.2x2.fill" }}
          androidSrc={<VectorIcon family={MaterialIcons} name="dashboard" />}
        />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="profile">
        <Label>Profile</Label>
        <Icon
          sf={{ default: "person.crop.circle", selected: "person.crop.circle.fill" }}
          androidSrc={<VectorIcon family={MaterialIcons} name="person" />}
        />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
