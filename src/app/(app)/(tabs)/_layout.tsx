import { useCurrentCall } from "@features/campus";
import { MediaBlockedSheet, useCallMute } from "@features/room";
import { FloatingCall } from "@shared/components";
import { Tabs } from "expo-router";
import { PlatformPressable } from "expo-router/build/react-navigation";
import {
  CalendarCheck2,
  type LucideIcon,
  Map,
  MessageCircle,
  MessageCircleWarning,
  UserRound,
} from "lucide-react-native";
import React from "react";
import { ColorValue, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useCSSVariable, useResolveClassNames } from "uniwind";

/** How far each side of the pill travels: the icon's px-4 padding. */
const PILL_GROWTH = 16;
/** How far a tab shrinks under your finger. */
const PRESSED_SCALE = 0.92;
/** Settles with one small overshoot (damping ratio about 0.8). */
const RELEASE_SPRING = { damping: 22, stiffness: 320, mass: 0.6 };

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
  const reduceMotion = useReducedMotion();

  const pill = useSharedValue(focused ? 1 : 0);

  React.useEffect(() => {
    const target = focused ? 1 : 0;
    pill.set(
      reduceMotion
        ? target
        : withTiming(target, {
            duration: 280,
            easing: Easing.out(Easing.cubic),
          }),
    );
  }, [focused, pill, reduceMotion]);

  // The pill opens sideways from behind the icon: its edges move out, so the
  // round ends stay round (scaleX would squash them), and it is solid within
  // the first third so the stretch is what you see.
  const pillStyle = useAnimatedStyle(() => {
    const inset = (1 - pill.get()) * PILL_GROWTH;
    return {
      left: inset,
      right: inset,
      opacity: Math.min(1, pill.get() * 3),
    };
  });

  return (
    <View className="mb-1 items-center justify-center px-4 py-0.5">
      <Animated.View
        style={[styles.pill, { backgroundColor: pillBg }, pillStyle]}
      />
      <IconComponent color={color as string} size={22} />
    </View>
  );
}

/**
 * The tab shrinks while your finger is down and springs back on release, so
 * every tap answers at once, including a tap on the tab you're already on.
 */
function TabButton(props: React.ComponentProps<typeof PlatformPressable>) {
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(1);

  const style = useAnimatedStyle(() => ({
    transform: [{ scale: scale.get() }],
  }));

  return (
    <Animated.View style={[styles.tabButton, style]}>
      <PlatformPressable
        {...props}
        android_ripple={{ color: "transparent" }}
        pressColor="transparent"
        pressOpacity={1}
        onPressIn={(event) => {
          if (!reduceMotion) {
            scale.set(withTiming(PRESSED_SCALE, { duration: 90 }));
          }
          props.onPressIn?.(event);
        }}
        onPressOut={(event) => {
          if (!reduceMotion) {
            scale.set(withSpring(1, RELEASE_SPRING));
          }
          props.onPressOut?.(event);
        }}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  tabButton: { flex: 1 },
  pill: { position: "absolute", top: 0, bottom: 0, borderRadius: 999 },
});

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
