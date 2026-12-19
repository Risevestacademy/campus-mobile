import { TabButton, TabIcon } from "@shared/components/TabBarItem";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { Map } from "lucide-react-native";
import React from "react";
import { StyleSheet, Text } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

jest.mock("expo-router/build/react-navigation", () => {
  const { Pressable } = jest.requireActual("react-native");
  return { PlatformPressable: Pressable };
});

const flat = (testID: string) =>
  StyleSheet.flatten(
    screen.getByTestId(testID, { includeHiddenElements: true }).props.style,
  );

afterEach(() => {
  jest.mocked(useReducedMotion).mockReturnValue(false);
});

describe("TabButton", () => {
  it.each([
    [false, { transform: [{ scale: 0.97 }], opacity: 1 }],
    [true, { transform: [{ scale: 1 }], opacity: 0.6 }],
  ])(
    "answers a press at once (Reduce Motion %s), then lets go",
    async (reduceMotion, pressedStyle) => {
      jest.mocked(useReducedMotion).mockReturnValue(reduceMotion);
      const onPressIn = jest.fn();
      const onPressOut = jest.fn();
      await render(
        <TabButton testID="tab" onPressIn={onPressIn} onPressOut={onPressOut}>
          <Text>Campus</Text>
        </TabButton>,
      );

      await fireEvent(screen.getByTestId("tab"), "pressIn");
      expect(flat("tab-button-frame")).toEqual(
        expect.objectContaining(pressedStyle),
      );

      await fireEvent(screen.getByTestId("tab"), "pressOut");
      expect(flat("tab-button-frame")).toEqual(
        expect.objectContaining({ transform: [{ scale: 1 }], opacity: 1 }),
      );
      // React Navigation still hears the press.
      expect(onPressIn).toHaveBeenCalledTimes(1);
      expect(onPressOut).toHaveBeenCalledTimes(1);
    },
  );
});

describe("TabIcon", () => {
  it("shows the pill only on the focused tab, moving nothing but transform and opacity", async () => {
    const { rerender } = await render(
      <TabIcon IconComponent={Map} color="#000" focused={false} />,
    );
    expect(flat("tab-pill")).toEqual(
      expect.objectContaining({
        opacity: 0,
        transitionProperty: ["opacity", "transform"],
      }),
    );

    await rerender(<TabIcon IconComponent={Map} color="#000" focused />);
    expect(flat("tab-pill")).toEqual(
      expect.objectContaining({ opacity: 1, transform: [{ scale: 1 }] }),
    );
  });

  it("switches the pill at once with Reduce Motion on", async () => {
    jest.mocked(useReducedMotion).mockReturnValue(true);
    await render(<TabIcon IconComponent={Map} color="#000" focused />);

    expect(flat("tab-pill")).toEqual(
      expect.objectContaining({ transitionDuration: 0 }),
    );
  });
});
