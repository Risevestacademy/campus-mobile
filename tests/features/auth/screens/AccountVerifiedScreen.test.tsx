import AccountVerifiedScreen from "@features/auth/screens/AccountVerifiedScreen";
import { useSessionStore } from "@store/session";
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import React from "react";

const mockPush = jest.fn();
const mockReplace = jest.fn();

jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
  }),
}));

describe("AccountVerifiedScreen", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("renders welcome message and navigation buttons", async () => {
    await render(<AccountVerifiedScreen />);

    expect(screen.getByText("Welcome to Campus!")).toBeTruthy();
    expect(screen.getByText("Connected successfully")).toBeTruthy();
    expect(screen.getByText("Go to Campus")).toBeTruthy();
    expect(screen.getByText("View your profile")).toBeTruthy();
  });

  it("finishes onboarding and opens Campus when Go to Campus is pressed", async () => {
    useSessionStore.setState({ onboarding: true });
    await render(<AccountVerifiedScreen />);

    await fireEvent.press(screen.getByText("Go to Campus"));

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith("/(app)/(tabs)/(campus)");
    });
    expect(useSessionStore.getState().onboarding).toBe(false);
  });

  it("does nothing yet when View your profile is pressed", async () => {
    await render(<AccountVerifiedScreen />);

    await fireEvent.press(screen.getByText("View your profile"));

    expect(mockPush).not.toHaveBeenCalled();
    expect(mockReplace).not.toHaveBeenCalled();
  });
});
