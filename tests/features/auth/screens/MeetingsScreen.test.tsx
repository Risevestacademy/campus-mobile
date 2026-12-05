import MeetingsScreen from "@features/auth/screens/MeetingsScreen";
import { useSessionStore } from "@store/session";
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import React from "react";

const mockReplace = jest.fn();

jest.mock("expo-router", () => ({
  useRouter: () => ({ replace: mockReplace }),
}));

describe("MeetingsScreen", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useSessionStore.setState({ status: "authenticated", onboarding: true });
  });

  it("finishes onboarding and enters the app", async () => {
    await render(<MeetingsScreen />);

    await fireEvent.press(screen.getByText("Enter App"));

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith("/(app)/(tabs)/(campus)");
    });
    expect(useSessionStore.getState().onboarding).toBe(false);
  });
});
