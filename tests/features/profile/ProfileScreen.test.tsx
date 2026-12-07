import { ProfileScreen } from "@features/profile";
import { useProjectsStore } from "@features/profile/store";
import { fireEvent, render, screen } from "@testing-library/react-native";
import React from "react";

const mockPush = jest.fn();

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn() }),
}));

jest.mock("@shared/hooks/useLogout", () => ({
  useLogout: () => ({ logout: jest.fn(), isLoading: false }),
}));

// The header and the feedback sheet have their own tests and data.
jest.mock("@features/profile/components/ProfileHeader", () => ({
  DefaultHeader: () => null,
  HeaderWithBack: () => null,
}));
jest.mock("@features/profile/components/NewFeedbackBottomSheet", () => ({
  NewFeedbackBottomSheet: () => null,
}));

const SAMPLE = useProjectsStore.getState().projects;

describe("ProfileScreen projects", () => {
  beforeEach(() => {
    mockPush.mockClear();
    useProjectsStore.setState({ projects: SAMPLE });
  });

  it("counts your projects and the one pinned", async () => {
    await render(<ProfileScreen />);

    expect(
      screen.getByText(`${SAMPLE.length} projects · 1 pinned`),
    ).toBeTruthy();
  });

  it("counts a single project in the singular, with none pinned", async () => {
    useProjectsStore.setState({
      projects: [{ ...SAMPLE[0]!, isPinned: false }],
    });
    await render(<ProfileScreen />);

    expect(screen.getByText("1 project · 0 pinned")).toBeTruthy();
    expect(screen.queryByText("Pinned to my desk")).toBeNull();
  });

  it("opens My Projects", async () => {
    await render(<ProfileScreen />);

    await fireEvent.press(screen.getByText("My projects"));

    expect(mockPush).toHaveBeenCalledWith("/projects");
  });

  it("shows the pinned project and opens it to edit", async () => {
    const pinned = SAMPLE.find((p) => p.isPinned)!;
    await render(<ProfileScreen />);

    expect(screen.getByText("Pinned to my desk")).toBeTruthy();
    await fireEvent.press(screen.getByLabelText(`Edit ${pinned.title}`));

    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/projects/[id]",
      params: { id: pinned.id },
    });
  });
});
