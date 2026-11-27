import type { ServerMessage } from "@shared/lib/ws";
import { useWorldStore } from "@store/world";
import { fireEvent, render, screen } from "@testing-library/react-native";

import { BroadcastBanner } from "../../../src/feature/room/components/BroadcastBanner";

const mockToastError = jest.fn();

// The shared components barrel brings in expo-router.
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn() }),
}));

jest.mock("@shared/components/atoms", () => ({
  ...jest.requireActual("@shared/components/atoms"),
  toast: {
    success: jest.fn(),
    error: (...args: unknown[]) => mockToastError(...args),
  },
}));

const mockSetMicrophoneEnabled = jest.fn();

const mockNobody = {
  connected: true,
  canSpeak: false,
  speakers: [] as string[],
  speaking: false,
};
let mockBroadcast = mockNobody;

// What the room reports is `useBroadcast`'s own test.
jest.mock("../../../src/feature/room/hooks/useBroadcast", () => ({
  useBroadcast: () => ({
    ...mockBroadcast,
    room: {
      localParticipant: { setMicrophoneEnabled: mockSetMicrophoneEnabled },
    },
  }),
}));

function knowPlayers() {
  useWorldStore
    .getState()
    .apply({ type: "welcome", userId: "me", mode: "avatar" } as ServerMessage);
  useWorldStore.getState().apply({
    type: "snapshot",
    players: [
      {
        userId: "ada",
        x: 0,
        y: 0,
        facing: "down",
        displayName: "Ada",
        spriteKey: null,
        status: "available",
        statusUntil: null,
        spaceKey: "library",
      },
    ],
    spaces: [],
    lockedSpaces: [],
  } as unknown as ServerMessage);
}

/** Renders the banner for the broadcast room as `next` has it. */
async function show(next: Partial<typeof mockNobody>) {
  mockBroadcast = { ...mockBroadcast, ...next };
  const view = await render(<BroadcastBanner />);
  return async (change: Partial<typeof mockNobody>) => {
    mockBroadcast = { ...mockBroadcast, ...change };
    await view.rerender(<BroadcastBanner />);
  };
}

describe("BroadcastBanner", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockBroadcast = mockNobody;
    useWorldStore.getState().reset();
    knowPlayers();
  });

  it("stays hidden while nobody broadcasts", async () => {
    await show({});

    expect(screen.queryByTestId("broadcast-banner")).toBeNull();
  });

  it("offers an admin nothing until the room is joined", async () => {
    await show({ connected: false, canSpeak: true });

    expect(screen.queryByTestId("broadcast-banner")).toBeNull();
  });

  it("says who is broadcasting, with nothing to mute", async () => {
    await show({ speakers: ["ada"] });

    expect(screen.getByText("Ada")).toBeTruthy();
    expect(screen.getByText("LIVE")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("lets an admin start and end their own broadcast", async () => {
    const change = await show({ canSpeak: true });

    await fireEvent.press(screen.getByLabelText("Broadcast to campus"));
    expect(mockSetMicrophoneEnabled).toHaveBeenLastCalledWith(true);

    await change({ speaking: true });
    expect(screen.getByText("You")).toBeTruthy();

    await fireEvent.press(screen.getByLabelText("End your broadcast"));
    expect(mockSetMicrophoneEnabled).toHaveBeenLastCalledWith(false);
  });

  it("says so when the microphone can't be used", async () => {
    mockSetMicrophoneEnabled.mockRejectedValueOnce(new Error("denied"));
    await show({ canSpeak: true });

    await fireEvent.press(screen.getByLabelText("Broadcast to campus"));

    expect(mockToastError).toHaveBeenCalledWith(
      "Allow Campus to use your microphone in Settings to broadcast.",
      "Can't broadcast",
    );
  });
});
