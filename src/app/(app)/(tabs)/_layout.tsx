import { useCurrentCall } from "@features/campus";
import { MediaBlockedSheet, useCallMute } from "@features/room";
import { FloatingCall } from "@shared/components";
import { TabButton, TabIcon } from "@shared/components/TabBarItem";
import { Tabs } from "expo-router";
import {
  CalendarCheck2,
  type LucideIcon,
  Map,
  MessageCircle,
  MessageCircleWarning,
  UserRound,
} from "lucide-react-native";
import { ColorValue, View } from "react-native";
import { useCSSVariable, useResolveClassNames } from "uniwind";

function tabIcon(IconComponent: LucideIcon) {
  const icon = ({
    color,
    focused,
  }: {
    color: ColorValue;
    focused: boolean;
  }) => (
    <TabIcon IconComponent={IconComponent} color={color} focused={focused} />
  );

  return icon;
}

export default function TabsLayout() {
  const activeFg = useCSSVariable("--color-text-link") as string;
  const inactiveFg = useCSSVariable("--color-text-muted") as string;
  const tabBarStyle = useResolveClassNames("bg-bg-card pt-2 h-20");
  const tabBarLabelStyle = useResolveClassNames("text-label");
  const currentCall = useCurrentCall();
  const mute = useCallMute();
  // Who is in earshot comes from world; mute is the app-wide room's mic.
  const call = currentCall
    ? {
        ...currentCall,
        muted: mute.muted,
        onToggleMute: mute.canToggle ? mute.toggle : undefined,
      }
    : null;
  // The call floats 10px above the tab bar, over every tab.
  const tabBarHeight =
    typeof tabBarStyle.height === "number" ? tabBarStyle.height : 80;

  return (
    <View className="flex-1">
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarStyle,
          tabBarActiveTintColor: activeFg,
          tabBarInactiveTintColor: inactiveFg,
          tabBarLabelStyle,
          tabBarButton: (props) => <TabButton {...props} />,
        }}
      >
        <Tabs.Screen
          name="(campus)"
          options={{
            title: "Campus",
            tabBarIcon: tabIcon(Map),
          }}
        />
        <Tabs.Screen
          name="(messages)"
          options={{
            title: "Chat",
            tabBarIcon: tabIcon(MessageCircle),
          }}
        />
        <Tabs.Screen
          name="(calendar)"
          options={{
            title: "Schedule",
            tabBarIcon: tabIcon(CalendarCheck2),
          }}
        />
        <Tabs.Screen
          name="(notifications)"
          options={{
            title: "Notices",
            tabBarIcon: tabIcon(MessageCircleWarning),
          }}
        />
        <Tabs.Screen
          name="(profile)"
          options={{
            title: "Me",
            tabBarIcon: tabIcon(UserRound),
          }}
        />
      </Tabs>
      <FloatingCall call={call} bottomOffset={tabBarHeight + 10} />
      <MediaBlockedSheet
        visible={mute.permissionDenied}
        onDismiss={mute.dismissPermissionDenied}
      />
    </View>
  );
}
