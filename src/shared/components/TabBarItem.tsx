import { PlatformPressable } from "expo-router/build/react-navigation";
import type { LucideIcon } from "lucide-react-native";
import React from "react";
import { type ColorValue, StyleSheet, View } from "react-native";
import Animated, {
  cubicBezier,
  useReducedMotion,
} from "react-native-reanimated";
import { useCSSVariable } from "uniwind";

// Reanimated's native CSS transitions accept only predefined easing names as
// strings; a custom curve must come from cubicBezier(), or it throws on device.
const EASE_OUT = cubicBezier(0.23, 1, 0.32, 1);
/** Tabs are pressed all day, so the answer stays small: 3% and 120 ms. */
const PRESSED_SCALE = 0.97;
const PRESS_MS = 120;
/** The pill grows evenly from just inside its size, so its ends stay round. */
const PILL_HIDDEN_SCALE = 0.9;
const PILL_MS = 150;

/** A tab's icon, with a pill behind it while the tab is focused. */
export function TabIcon({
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

  return (
    <View className="mb-1 items-center justify-center px-4 py-0.5">
      <Animated.View
        testID="tab-pill"
        style={[
          styles.pill,
          {
            backgroundColor: pillBg,
            opacity: focused ? 1 : 0,
            transform: [{ scale: focused ? 1 : PILL_HIDDEN_SCALE }],
            transitionProperty: ["opacity", "transform"],
            transitionDuration: reduceMotion ? 0 : PILL_MS,
            transitionTimingFunction: EASE_OUT,
          },
        ]}
      />
      <IconComponent color={color as string} size={22} />
    </View>
  );
}

/**
 * The tab shrinks a little while your finger is down, so every tap answers at
 * once, including a tap on the tab you're already on. With Reduce Motion on it
 * dims instead of moving.
 */
export function TabButton(
  props: React.ComponentProps<typeof PlatformPressable>,
) {
  const reduceMotion = useReducedMotion();
  const [pressed, setPressed] = React.useState(false);

  return (
    <Animated.View
      testID="tab-button-frame"
      style={[
        styles.tabButton,
        {
          transform: [{ scale: pressed && !reduceMotion ? PRESSED_SCALE : 1 }],
          opacity: pressed && reduceMotion ? 0.6 : 1,
          transitionProperty: ["transform", "opacity"],
          transitionDuration: PRESS_MS,
          transitionTimingFunction: EASE_OUT,
        },
      ]}
    >
      <PlatformPressable
        {...props}
        android_ripple={{ color: "transparent" }}
        pressColor="transparent"
        pressOpacity={1}
        onPressIn={(event) => {
          setPressed(true);
          props.onPressIn?.(event);
        }}
        onPressOut={(event) => {
          setPressed(false);
          props.onPressOut?.(event);
        }}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  tabButton: { flex: 1 },
  pill: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: 999,
  },
});
