import { ApiError } from "@core/api/error";
import { DeskScreen } from "@features/profile";
import { ProfileService } from "@services/profile";
import type { Avatar } from "@shared/lib/generated/world-protocol";
import type { ServerMessage } from "@shared/lib/ws";
import { useWorldStore } from "@store/world";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import React from "react";

let mockParams: { userId?: string } = {};
const mockPush = jest.fn();

jest.mock("expo-router", () => ({
  useLocalSearchParams: () => mockParams,
  useRouter: () => ({ push: mockPush, back: jest.fn(), canGoBack: () => true }),
}));

const mockMe = jest.fn();
jest.mock("@shared/hooks/useMe", () => ({ useMe: () => mockMe() }));

const mockSend = jest.fn(() => true);
jest.mock("@shared/hooks/useWs", () => ({
  useWs: () => ({ send: mockSend }),
}));

const mockToastSuccess = jest.fn();
const mockToastError = jest.fn();
jest.mock("@shared/components/atoms", () => ({
  ...jest.requireActual("@shared/components/atoms"),
  toast: {
    success: (...args: unknown[]) => mockToastSuccess(...args),
    error: (...args: unknown[]) => mockToastError(...args),
  },
}));

const me = {
  user: { id: "me" },
  memberships: [{ cohortId: "c1" }],
};

type Profile = Awaited<ReturnType<typeof ProfileService.viewMemberProfile>>;

function profile(id: string, overrides: Partial<Profile> = {}): Profile {
  return {
    id,
    email: `${id}@campus.local`,
    firstName: null,
    lastName: null,
    displayName: id === "me" ? "Me" : "Bo",
    bio: null,
    avatarUrl: null,
    spriteKey: null,
    memberships: [
      {
        role: "student",
        cohort: { id: "c1", name: "Cohort 1" },
        track: { id: "t1", name: "Design" },
      },
    ],
    ...overrides,
  } as Profile;
}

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

/** You, and optionally Bo, on campus in the library. */
function arrive(withBo = true) {
  apply({ type: "welcome", userId: "me", mode: "avatar" });
  apply({
    type: "snapshot",
    players: [player("me"), ...(withBo ? [player("bo")] : [])],
    spaces: [{ spaceKey: "library", name: "Library" }],
  });
}

async function renderDesk() {
  const client = new QueryClient({
    // No garbage-collection timers left running after the test.
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  await render(
    <QueryClientProvider client={client}>
      <DeskScreen />
    </QueryClientProvider>,
  );
}

const viewProfile = () => jest.spyOn(ProfileService, "viewMemberProfile");

describe("DeskScreen", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useWorldStore.getState().reset();
    mockParams = {};
    mockMe.mockReturnValue({ data: me, isLoading: false });
    mockSend.mockReturnValue(true);
    viewProfile().mockImplementation(async (id) => profile(id));
  });

  describe("your own desk", () => {
    it("opens without a userId, with your settings and no actions", async () => {
      await renderDesk();

      expect(
        await screen.findByText("Desks are claimed on desktop"),
      ).toBeTruthy();
      expect(screen.getByLabelText("Edit bio")).toBeTruthy();
      // Nowhere to save them yet: on, as things are, and can't be changed.
      for (const id of [
        "availability-switch",
        "waves-switch",
        "portfolio-switch",
      ]) {
        expect(screen.getByTestId(id)).toBeDisabled();
        expect(screen.getByTestId(id)).toBeChecked();
      }
      expect(screen.getAllByText("Coming soon")).toHaveLength(3);
      expect(screen.queryByLabelText(/^Go to/)).toBeNull();
      expect(ProfileService.viewMemberProfile).toHaveBeenCalledWith("me");
    });

    it("opens with your own id too", async () => {
      mockParams = { userId: "me" };
      await renderDesk();

      expect(
        await screen.findByText("Desks are claimed on desktop"),
      ).toBeTruthy();
      expect(
        screen.getByText(
          "Add a short bio so people know what you're working on.",
        ),
      ).toBeTruthy();
    });

    it("doesn't guess where you are before it knows who you are", async () => {
      mockParams = { userId: "me" };
      mockMe.mockReturnValue({ data: undefined, isLoading: true });
      await renderDesk();

      expect(screen.queryByText("Not on campus")).toBeNull();
      expect(screen.queryByText("Desks are claimed on desktop")).toBeNull();
      expect(screen.getAllByLabelText("Loading").length).toBeGreaterThan(0);
    });

    it("edits your bio on the edit profile screen", async () => {
      await renderDesk();

      await fireEvent.press(await screen.findByLabelText("Edit bio"));

      expect(mockPush).toHaveBeenCalledWith("/edit-profile");
    });
  });

  describe("someone else's desk", () => {
    beforeEach(() => {
      mockParams = { userId: "bo" };
    });

    it("shows their actions, and no settings", async () => {
      await renderDesk();

      expect(await screen.findByText("No bio yet.")).toBeTruthy();
      expect(screen.getByLabelText("Wave Bo")).toBeTruthy();
      expect(screen.getByLabelText("Message Bo")).toBeTruthy();
      expect(screen.queryByLabelText("Edit bio")).toBeNull();
      expect(screen.queryByTestId("availability-switch")).toBeNull();
    });

    it("shows their bio", async () => {
      viewProfile().mockResolvedValue(profile("bo", { bio: " Drawing. " }));
      await renderDesk();

      expect(await screen.findByText("“Drawing.”")).toBeTruthy();
    });

    it("can't wave or message yet", async () => {
      await renderDesk();

      expect(await screen.findByLabelText("Wave Bo")).toBeDisabled();
      expect(screen.getByLabelText("Message Bo")).toBeDisabled();
    });

    it("names the cohort you're in now when you share several", async () => {
      viewProfile().mockResolvedValue(
        profile("bo", {
          memberships: [
            {
              role: "student",
              cohort: { id: "c2", name: "Cohort 2" },
              track: { id: "t2", name: "Product" },
            },
            {
              role: "student",
              cohort: { id: "c1", name: "Cohort 1" },
              track: { id: "t1", name: "Design" },
            },
          ],
        } as Partial<Profile>),
      );
      await renderDesk();

      expect(await screen.findByText("Design · Cohort 1")).toBeTruthy();
    });

    it("falls back to their first cohort, without a track for staff", async () => {
      viewProfile().mockResolvedValue(
        profile("bo", {
          memberships: [
            {
              role: "mentor",
              cohort: { id: "c9", name: "Cohort 9" },
              track: null,
            },
          ],
        } as Partial<Profile>),
      );
      await renderDesk();

      expect(await screen.findByText("Cohort 9")).toBeTruthy();
    });

    it("says where they are, and walks you there", async () => {
      arrive();
      await renderDesk();

      expect(await screen.findByText("Library")).toBeTruthy();
      await fireEvent.press(screen.getByLabelText("Go to Bo"));

      expect(mockSend).toHaveBeenCalledWith({ type: "goTo", userId: "bo" });
      expect(mockToastSuccess).toHaveBeenCalledWith("Walking to Bo");
    });

    it("says so, and doesn't claim to walk, when campus isn't connected", async () => {
      arrive();
      mockSend.mockReturnValue(false);
      await renderDesk();

      await fireEvent.press(await screen.findByLabelText("Go to Bo"));

      expect(mockToastError).toHaveBeenCalledWith(
        "You're not connected to campus right now.",
        "Can't walk there",
      );
      expect(mockToastSuccess).not.toHaveBeenCalled();
    });

    it("can't go to them while they're off campus", async () => {
      arrive(false);
      await renderDesk();

      expect(await screen.findByText("Not on campus")).toBeTruthy();
      expect(screen.getByLabelText("Go to Bo")).toBeDisabled();
    });

    it("can't go to them while another device stands for you", async () => {
      arrive();
      await act(() => apply({ type: "watching" }));
      await renderDesk();

      expect(await screen.findByLabelText("Go to Bo")).toBeDisabled();
    });
  });

  describe("when the desk doesn't load", () => {
    beforeEach(() => {
      mockParams = { userId: "bo" };
    });

    it("says you can only see desks in your cohorts", async () => {
      viewProfile().mockRejectedValue(
        new ApiError(404, {
          code: "NOT_FOUND",
          message: "Not found",
        } as ConstructorParameters<typeof ApiError>[1]),
      );
      await renderDesk();

      expect(
        await screen.findByText(
          "You can only see the desks of people in your cohorts.",
        ),
      ).toBeTruthy();
      expect(screen.queryByText("Try again")).toBeNull();
    });

    it("offers to try again on any other failure", async () => {
      viewProfile().mockRejectedValueOnce(new Error("offline"));
      await renderDesk();

      await fireEvent.press(await screen.findByText("Try again"));

      expect(await screen.findByText("No bio yet.")).toBeTruthy();
      expect(ProfileService.viewMemberProfile).toHaveBeenCalledTimes(2);
    });
  });
});
