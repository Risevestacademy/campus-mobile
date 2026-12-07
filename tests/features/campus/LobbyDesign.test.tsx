import { LobbyDesign } from "@features/campus/components/LobbyDesign";
import { render, screen } from "@testing-library/react-native";
import React from "react";
import { StyleSheet } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

const reducedMotion = useReducedMotion as jest.Mock;

/** Whether every shape in the drawing drifts. */
function shapesAnimate() {
  const shapes = screen.getAllByTestId("lobby-shape", {
    includeHiddenElements: true,
  });
  return shapes.map(
    (shape) => "animationName" in StyleSheet.flatten(shape.props.style),
  );
}

describe("LobbyDesign", () => {
  beforeEach(() => {
    reducedMotion.mockReturnValue(false);
  });

  it("drifts while you wait", async () => {
    await render(<LobbyDesign />);

    expect(shapesAnimate()).toEqual([true, true, true, true]);
  });

  it("stays still once the wait is over", async () => {
    await render(<LobbyDesign animate={false} />);

    expect(shapesAnimate()).toEqual([false, false, false, false]);
  });

  it("stays still with Reduce Motion on", async () => {
    reducedMotion.mockReturnValue(true);

    await render(<LobbyDesign />);

    expect(shapesAnimate()).toEqual([false, false, false, false]);
  });

  it("is hidden from screen readers", async () => {
    await render(<LobbyDesign />);

    expect(screen.queryByTestId("lobby-design")).toBeNull();
    expect(
      screen.getByTestId("lobby-design", { includeHiddenElements: true }),
    ).toBeTruthy();
  });
});
