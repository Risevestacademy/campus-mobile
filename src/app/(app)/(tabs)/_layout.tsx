import { useCurrentCall } from "@features/campus";
import { MediaBlockedSheet, useCallMute } from "@features/room";
import { FloatingCall } from "@shared/components";
import { Tabs } from "expo-router";
import { PlatformPressable } from "expo-router/build/react-navigation";
import {
  CalendarCheck2,
  type LucideIcon,
  Map,
  // MessageCircle, // chat tab hidden: chat now lives inside calls
  MessageCircleWarning,
  UserRound,
} from "lucide-react-native";
import React from "react";
import { ColorValue, StyleSheet, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useCSSVariable, useResolveClassNames } from "uniwind";

function AnimatedTabIcon({
  IconComponent,
  color,
  focused,
}: {
  IconComponent: LucideIcon;
  color: ColorValue;
  focused: boolean;
}) {
  const pillBg = useCSSVariable("--color-bg-hover") as string;

  const pill = useSharedValue(focused ? 1 : 0);
  const scale = useSharedValue(1);

  React.useEffect(() => {
    pill.value = withTiming(focused ? 1 : 0, { duration: 300 });

    if (focused) {
      scale.set(
        withSequence(
          withTiming(0.97, { duration: 150 }),
          withSpring(1, { damping: 5, stiffness: 220, mass: 0.6 }),
        ),
      );
    }
  }, [focused, pill, scale]);

  const pillStyle = useAnimatedStyle(() => ({
    opacity: pill.get(),
    transform: [{ scaleX: 0.3 + 0.7 * pill.get() }],
  }));

  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.get() }],
  }));

  return (
    <View className="mb-1 items-center justify-center px-4 py-0.5">
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: pillBg, borderRadius: 999 },
          pillStyle,
        ]}
      />
      <Animated.View style={iconStyle}>
        <IconComponent color={color as string} size={22} />
      </Animated.View>
    </View>
  );
}

function tabIcon(IconComponent: LucideIcon) {
  const icon = ({
    color,
    focused,
  }: {
    color: ColorValue;
    focused: boolean;
  }) => (
    <AnimatedTabIcon
      IconComponent={IconComponent}
      color={color}
      focused={focused}
    />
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
          tabBarButton: (props) => (
            <PlatformPressable
              {...props}
              android_ripple={{ color: "transparent" }}
              pressColor="transparent"
              pressOpacity={1}
            />
          ),
        }}
      >
        <Tabs.Screen
          name="(campus)"
          options={{
            title: "Campus",
            tabBarIcon: tabIcon(Map),
          }}
        />
        {/* Chat tab hidden: chat is localized to calls (see room chat).
        <Tabs.Screen
          name="(messages)"
          options={{
            title: "Chat",
            tabBarIcon: tabIcon(MessageCircle),
          }}
        />
        */}
        {/* href: null keeps the route but removes it from the tab bar. */}
        <Tabs.Screen name="(messages)" options={{ href: null }} />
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
