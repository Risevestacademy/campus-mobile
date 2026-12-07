import { HappeningAroundYou } from "@features/campus/components";
import { ProfileService } from "@services/profile";
import type { Avatar } from "@shared/lib/generated/world-protocol";
import type { ServerMessage } from "@shared/lib/ws";
import { useWorldStore } from "@store/world";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import React from "react";

const mockPush = jest.fn();

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn() }),
}));

const mockSend = jest.fn(() => true);

jest.mock("@shared/hooks/useWs", () => ({
  useWs: () => ({ send: mockSend }),
}));

jest.mock("@shared/hooks/useMe", () => ({
  useMe: () => ({
    data: {
      user: { id: "Me", displayName: "Me", avatarUrl: null },
      memberships: [{ cohortId: "c1" }],
    },
  }),
}));

const mockToastSuccess = jest.fn();
jest.mock("@shared/components/atoms", () => ({
  ...jest.requireActual("@shared/components/atoms"),
  toast: {
    success: (...args: unknown[]) => mockToastSuccess(...args),
    error: jest.fn(),
  },
}));

async function renderAround() {
  const client = new QueryClient({
    // No garbage-collection timers left running after the test.
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  await render(
    <QueryClientProvider client={client}>
      <HappeningAroundYou />
    </QueryClientProvider>,
  );
}

const bo = {
  id: "Bo",
  email: "bo@campus.local",
  firstName: "Bo",
  lastName: null,
  displayName: "Bo",
  bio: "Drawing all day.",
  avatarUrl: null,
  spriteKey: null,
  memberships: [
    {
      role: "student",
      cohort: { id: "c1", name: "Cohort 1" },
      track: { id: "t1", name: "Design" },
    },
  ],
} as unknown as Awaited<ReturnType<typeof ProfileService.viewMemberProfile>>;

function player(userId: string, overrides: Partial<Avatar> = {}): Avatar {
  return {
    userId,
    x: 0,
    y: 0,
    facing: "down",
    displayName: userId,
    spriteKey: null,
    status: "available",
    statusUntil: null,
    spaceKey: "library",
    ...overrides,
  };
}

const apply = (message: unknown) =>
  useWorldStore.getState().apply(message as ServerMessage);

function arrive(...others: Avatar[]) {
  apply({ type: "welcome", userId: "Me" });
  apply({
    type: "snapshot",
    players: [player("Me"), ...others],
    spaces: [{ spaceKey: "library", name: "Library" }],
  });
}

describe("HappeningAroundYou", () => {
  beforeEach(() => {
    mockSend.mockClear();
    mockPush.mockClear();
    mockToastSuccess.mockClear();
    useWorldStore.getState().reset();
  });

  it("shows nothing before world's first snapshot", async () => {
    await renderAround();

    expect(screen.queryByText("AROUND YOU")).toBeNull();
  });

  it("says so when nobody else is in your space", async () => {
    arrive();
    await renderAround();

    expect(screen.getByText("Library")).toBeTruthy();
    expect(screen.getByText("Nobody else is here right now.")).toBeTruthy();
  });

  describe("someone's card", () => {
    beforeEach(() => {
      jest.spyOn(ProfileService, "viewMemberProfile").mockResolvedValue(bo);
    });

    afterEach(() => {
      jest.restoreAllMocks();
    });

    it("opens from their row with who they are and their bio", async () => {
      arrive(player("Bo"));
      await renderAround();

      await fireEvent.press(screen.getByLabelText("Open Bo's card"));

      expect(await screen.findByText("Drawing all day.")).toBeTruthy();
      expect(screen.getByText("Student · Design")).toBeTruthy();
      expect(ProfileService.viewMemberProfile).toHaveBeenCalledWith("Bo");
      // Their status, as a dot on the avatar.
      expect(
        screen.getByTestId("person-status", { includeHiddenElements: true }),
      ).toBeTruthy();
      // No desk yet: just the card, until you choose View Desk.
      expect(mockPush).not.toHaveBeenCalled();
    });

    it("has Wave and Message dimmed, and Go to walking you over", async () => {
      arrive(player("Bo"));
      await renderAround();
      await fireEvent.press(screen.getByLabelText("Open Bo's card"));
      await screen.findByText("Drawing all day.");

      expect(screen.getByLabelText("Wave Bo")).toBeDisabled();
      expect(screen.getByLabelText("Message Bo")).toBeDisabled();

      await fireEvent.press(screen.getByLabelText("Go to Bo"));

      expect(mockSend).toHaveBeenCalledWith({ type: "goTo", userId: "Bo" });
      expect(mockToastSuccess).toHaveBeenCalledWith("Walking to Bo");
    });

    it("shows where they are, and opens their desk from View Desk", async () => {
      arrive(player("Bo"));
      await renderAround();
      await fireEvent.press(screen.getByLabelText("Open Bo's card"));
      await screen.findByText("Drawing all day.");

      // The header, Bo's row, and the card.
      expect(screen.getAllByText("Library")).toHaveLength(3);
      expect(screen.getByText("Nothing pinned yet.")).toBeTruthy();

      await fireEvent.press(screen.getByLabelText("View Bo's desk"));

      expect(mockPush).toHaveBeenCalledWith({
        pathname: "/desk",
        params: { userId: "Bo" },
      });
    });

    it("keeps following them when they walk into earshot", async () => {
      arrive(player("Bo"));
      await renderAround();
      await fireEvent.press(screen.getByLabelText("Open Bo's card"));
      await screen.findByText("Drawing all day.");

      await act(() => apply({ type: "nearby", userIds: ["Bo"] }));

      expect(screen.queryByText("Not on campus")).toBeNull();
      expect(screen.getByLabelText("Go to Bo")).not.toBeDisabled();
    });

    it("says where they've gone when they leave your space", async () => {
      arrive(player("Bo"));
      await renderAround();
      await fireEvent.press(screen.getByLabelText("Open Bo's card"));
      await screen.findByText("Drawing all day.");

      await act(() =>
        apply({ type: "spaceChanged", userId: "Bo", spaceKey: "studio" }),
      );

      expect(screen.getByText("studio")).toBeTruthy();
      expect(screen.queryByText("Not on campus")).toBeNull();
      expect(screen.getByLabelText("Go to Bo")).not.toBeDisabled();
    });

    it("can't walk over while another device stands for you", async () => {
      arrive(player("Bo"));
      await act(() => apply({ type: "watching" }));
      await renderAround();
      await fireEvent.press(screen.getByLabelText("Open Bo's card"));
      await screen.findByText("Drawing all day.");

      expect(screen.getByLabelText("Go to Bo")).toBeDisabled();
    });
  });

  it("lists people in your space with their status, Wave and Navigate", async () => {
    arrive(player("Bo", { status: "busy" }));
    await renderAround();

    expect(screen.getByText("Bo")).toBeTruthy();
    // Status shows as a dot on the avatar, not in words.
    expect(screen.queryByText(/Busy/)).toBeNull();
    // In the card's header, and under Bo's name.
    expect(screen.getAllByText("Library")).toHaveLength(2);
    expect(screen.getByLabelText("Open Bo's card")).toHaveAccessibilityValue({
      text: "busy",
    });
    expect(screen.getByLabelText("Wave at Bo")).toBeTruthy();
    expect(screen.getByLabelText("Navigate to Bo")).toBeTruthy();
    expect(screen.queryByText("Join")).toBeNull();
  });

  it("offers Join for the conversation within earshot and enters the room", async () => {
    arrive(player("Ada"), player("Cy"), player("Bo"));
    await renderAround();

    await act(() => apply({ type: "nearby", userIds: ["Ada", "Cy"] }));

    expect(screen.getByText("You, Ada & Cy")).toBeTruthy();
    expect(screen.queryByLabelText("Wave at You, Ada & Cy")).toBeNull();
    // Bo is in the space but out of earshot: listed on their own.
    expect(screen.getByLabelText("Wave at Bo")).toBeTruthy();

    await fireEvent.press(screen.getByLabelText("Join You, Ada & Cy"));

    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/(app)/space/[id]",
      params: { id: "library" },
    });
  });

  it("treats everyone in a whole-room space as one conversation", async () => {
    arrive(player("Ada"), player("Bo"));
    await renderAround();

    // World sends no `nearby` here: the space's call reaches everybody.
    await act(() => apply({ type: "call", call: { hearing: "room" } }));

    expect(screen.getByText("You, Ada & Bo")).toBeTruthy();
    expect(screen.getByLabelText("Join You, Ada & Bo")).toBeTruthy();
    expect(screen.queryByLabelText("Wave at Bo")).toBeNull();
  });

  it("asks world to take you to someone when you tap Navigate", async () => {
    arrive(player("Bo"));
    await renderAround();

    await fireEvent.press(screen.getByLabelText("Navigate to Bo"));

    expect(mockSend).toHaveBeenCalledWith({ type: "goTo", userId: "Bo" });
  });

  it("offers no walking or call while another device stands for you", async () => {
    arrive(player("Ada"), player("Bo"));
    await act(() => apply({ type: "watching" }));
    await renderAround();

    await act(() => apply({ type: "nearby", userIds: ["Ada"] }));

    expect(screen.getByLabelText("Wave at Bo")).toBeTruthy();
    expect(screen.queryByLabelText("Navigate to Bo")).toBeNull();
    expect(screen.queryByLabelText(/^In call with/)).toBeNull();
  });
});
