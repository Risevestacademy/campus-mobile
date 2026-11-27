import { renderHook } from "@testing-library/react-native";
import type { Room } from "livekit-client";
import React from "react";

import { BroadcastContext } from "../../../src/feature/room/context/broadcast";
import { useBroadcast } from "../../../src/feature/room/hooks/useBroadcast";
import {
  DUCKED_VOLUME,
  useBroadcastDucking,
} from "../../../src/feature/room/hooks/useBroadcastDucking";

const mockBroadcastRoom = { name: "broadcast-room" };
const mockLocal = { isMicrophoneEnabled: false };
type Remote = {
  identity: string;
  isMicrophoneEnabled?: boolean;
  setVolume?: jest.Mock;
};
let mockBroadcasting: Remote[] = [];
let mockSpace: Remote[] = [];

jest.mock("@livekit/react-native", () => ({
  useConnectionState: () => "connected",
  // Given a room, it's the broadcast one; otherwise the space call's.
  useRemoteParticipants: (options?: { room?: unknown }) =>
    options?.room === mockBroadcastRoom ? mockBroadcasting : mockSpace,
  useLocalParticipant: () => mockLocal,
}));

function wrapper(canSpeak: boolean) {
  const value = { room: mockBroadcastRoom as unknown as Room, canSpeak };
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return (
      <BroadcastContext.Provider value={value}>
        {children}
      </BroadcastContext.Provider>
    );
  };
}

beforeEach(() => {
  mockBroadcasting = [];
  mockSpace = [];
  mockLocal.isMicrophoneEnabled = false;
});

describe("useBroadcast", () => {
  it("reports whoever has a live microphone in the broadcast room", async () => {
    mockBroadcasting = [
      { identity: "ada:1", isMicrophoneEnabled: true },
      { identity: "bo:1", isMicrophoneEnabled: false },
    ];

    const { result } = await renderHook(() => useBroadcast(), {
      wrapper: wrapper(false),
    });

    expect(result.current).toMatchObject({
      canSpeak: false,
      speakers: ["ada"],
      speaking: false,
    });
  });

  it("knows when you, an admin, are broadcasting", async () => {
    mockLocal.isMicrophoneEnabled = true;

    const { result } = await renderHook(() => useBroadcast(), {
      wrapper: wrapper(true),
    });

    expect(result.current).toMatchObject({ canSpeak: true, speaking: true });
  });
});

describe("useBroadcastDucking", () => {
  it("plays the space call quieter while somebody broadcasts, then back up", async () => {
    const ada = { identity: "ada:1", setVolume: jest.fn() };
    mockSpace = [ada];
    const { rerender } = await renderHook(() => useBroadcastDucking(), {
      wrapper: wrapper(false),
    });
    expect(ada.setVolume).toHaveBeenLastCalledWith(1);

    mockBroadcasting = [{ identity: "cy:1", isMicrophoneEnabled: true }];
    await rerender({});
    expect(ada.setVolume).toHaveBeenLastCalledWith(DUCKED_VOLUME);

    mockBroadcasting = [];
    await rerender({});
    expect(ada.setVolume).toHaveBeenLastCalledWith(1);
  });
});
