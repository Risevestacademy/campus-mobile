import {
  BroadcastHost,
  SpaceCallProvider,
  SpaceRoomHost,
} from "@features/room";
import type { ServerMessage } from "@shared/lib/ws";
import { useWorldStore } from "@store/world";
import { act, render, screen } from "@testing-library/react-native";
import React from "react";

import Spaces from "../../src/app/(app)/(tabs)/(campus)/spaces";
import SpaceRoom from "../../src/app/(app)/space/[id]/index";
import SpaceInfo from "../../src/app/(app)/space/[id]/info";

const mockParams = { id: "library" };

jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: jest.fn(),
    back: jest.fn(),
    canGoBack: () => true,
  }),
  useLocalSearchParams: () => mockParams,
}));

const mockSend = jest.fn(() => true);

// The room walks you there; the space page asks to join over the socket.
jest.mock("@shared/hooks/useWs", () => ({
  useWs: () => ({
    status: "idle",
    subscribe: () => () => {},
    send: mockSend,
    rejoin: jest.fn(),
    socket: null,
  }),
}));

// The spaces read the calendar for live meetings; none here.
jest.mock("@features/campus/hooks/useHappeningNow", () => ({
  useHappeningNow: () => [],
}));

function arrive() {
  useWorldStore.getState().apply({
    type: "snapshot",
    players: [],
    spaces: [{ spaceKey: "library", name: "Library" }],
    lockableSpaces: [],
    lockedSpaces: [],
  } as unknown as ServerMessage);
}

describe("campus routes", () => {
  beforeEach(() => {
    useWorldStore.getState().reset();
    mockParams.id = "library";
    mockSend.mockClear();
  });

  it("renders the spaces route", async () => {
    await render(<Spaces />);

    expect(screen.getByText("All spaces")).toBeTruthy();
    expect(screen.getByLabelText("Go back")).toBeTruthy();
  });

  it("renders the space's room", async () => {
    mockParams.id = "main-hallway";
    await render(
      <SpaceCallProvider>
        <BroadcastHost>
          <SpaceRoomHost>
            <SpaceRoom />
          </SpaceRoomHost>
        </BroadcastHost>
      </SpaceCallProvider>,
    );

    expect(screen.queryByLabelText("Go back")).toBeNull();
    // Not in the space yet: opening it walks you there before any call.
    expect(screen.getByText("Walking to main-hallway…")).toBeTruthy();
    expect(mockSend).toHaveBeenCalledWith({
      type: "goToSpace",
      spaceKey: "main-hallway",
    });
  });

  describe("the space's page", () => {
    it("waits for the map before showing a space", async () => {
      await render(<SpaceInfo />);

      expect(screen.getByText("Campus is loading…")).toBeTruthy();
      expect(screen.getByLabelText("Go back")).toBeTruthy();
    });

    it("passes the space it names to the space screen", async () => {
      await render(<SpaceInfo />);
      await act(() => arrive());

      expect(screen.getByText("Library")).toBeTruthy();
    });

    it("says when the space isn't on the map", async () => {
      mockParams.id = "gone";
      await render(<SpaceInfo />);
      await act(() => arrive());

      expect(
        screen.getByText("This space isn't on the map any more."),
      ).toBeTruthy();
    });
  });
});
