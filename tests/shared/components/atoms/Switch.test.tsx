import { Switch } from "@shared/components/atoms";
import { fireEvent, render, screen } from "@testing-library/react-native";
import React from "react";

describe("Switch", () => {
  it.each([
    ["on when off", false, true],
    ["off when on", true, false],
  ])("turns %s", async (_, value, next) => {
    const onChange = jest.fn();
    await render(
      <Switch value={value} onChange={onChange} accessibilityLabel="Desk" />,
    );

    const toggle = screen.getByRole("switch", { name: "Desk" });
    expect(toggle.props.accessibilityState.checked).toBe(value);
    await fireEvent.press(toggle);

    expect(onChange).toHaveBeenCalledWith(next);
  });

  it("does nothing while disabled", async () => {
    const onChange = jest.fn();
    await render(<Switch value={false} onChange={onChange} disabled />);

    expect(screen.getByRole("switch")).toBeDisabled();
    await fireEvent.press(screen.getByRole("switch"));

    expect(onChange).not.toHaveBeenCalled();
  });

  it("can be told apart from other switches", async () => {
    await render(
      <>
        <Switch value onChange={jest.fn()} testID="waves" />
        <Switch value={false} onChange={jest.fn()} testID="portfolio" />
      </>,
    );

    expect(screen.getByTestId("waves")).toBeChecked();
    expect(screen.getByTestId("portfolio")).not.toBeChecked();
  });
});
