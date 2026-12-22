import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { NativeTabs } from "expo-router/native-tabs";
import { Platform } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";

/**
 * Direction A, "Native four": Today, Tasks, Projects, Profile as stock native tabs.
 * iOS 26: Liquid Glass tab bar from the system (no background set). Older iOS: system blur.
 * Android (design B): Material NavigationBar, soft amber indicator, selected label in text colour.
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
        selected: { color: android ? colors.text : colors.accentText },
      }}
      backgroundColor={android ? colors.nav : null}
      indicatorColor={android ? colors.soft : undefined}
      minimizeBehavior="onScrollDown"
    >
      <NativeTabs.Trigger name="today">
        <NativeTabs.Trigger.Label>Today</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: "sun.max", selected: "sun.max.fill" }}
          src={<NativeTabs.Trigger.VectorIcon family={MaterialIcons} name="calendar-today" />}
        />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="tasks">
        <NativeTabs.Trigger.Label>Tasks</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: "checklist", selected: "checklist" }}
          src={<NativeTabs.Trigger.VectorIcon family={MaterialIcons} name="check" />}
        />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="projects">
        <NativeTabs.Trigger.Label>Projects</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: "square.grid.2x2", selected: "square.grid.2x2.fill" }}
          src={<NativeTabs.Trigger.VectorIcon family={MaterialIcons} name="folder-open" />}
        />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="profile">
        <NativeTabs.Trigger.Label>Profile</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: "person.crop.circle", selected: "person.crop.circle.fill" }}
          src={<NativeTabs.Trigger.VectorIcon family={MaterialIcons} name="person-outline" />}
        />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
