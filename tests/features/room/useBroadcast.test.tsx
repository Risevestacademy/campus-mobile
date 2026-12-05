import { AudioSession } from "@livekit/react-native";
import { act, renderHook } from "@testing-library/react-native";
import { Room, RoomEvent } from "livekit-client";

import { useAudioSession } from "../../../src/feature/room/hooks/useAudioSession";
import { useBroadcastCall } from "../../../src/feature/room/hooks/useBroadcastCall";
import {
  BROADCAST_RETRY_MS,
  useBroadcastConnection,
} from "../../../src/feature/room/hooks/useBroadcastConnection";

const mockListeners = new Set<(message: unknown) => void>();
const mockWs = { status: "open" as string, rejoin: jest.fn() };

jest.mock("@shared/hooks/useWs", () => ({
  useWs: () => ({
    status: mockWs.status,
    rejoin: mockWs.rejoin,
    subscribe: (listener: (message: unknown) => void) => {
      mockListeners.add(listener);
      return () => mockListeners.delete(listener);
    },
  }),
}));

const mockCohort = { id: "cohort-1" as string | null };

jest.mock("@shared/hooks/useActiveCohort", () => ({
  useActiveCohort: () => ({ cohortId: mockCohort.id }),
}));

const emit = (message: unknown) =>
  act(() => mockListeners.forEach((listener) => listener(message)));

function jwt(claims: object) {
  const payload = btoa(JSON.stringify(claims))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  return `header.${payload}.signature`;
}

const broadcast = (expSeconds = 2_000_000_000, canSpeak = false) => ({
  url: "wss://media.example",
  room: "cohort-1-broadcast",
  token: jwt({ exp: expSeconds }),
  canSpeak,
});

beforeEach(() => {
  jest.clearAllMocks();
  mockListeners.clear();
  mockCohort.id = "cohort-1";
  mockWs.status = "open";
});

describe("useBroadcastCall", () => {
  it("leaves the broadcast room at once when another cohort is chosen", async () => {
    const { result, rerender } = await renderHook(() => useBroadcastCall());
    await emit({ type: "welcome", userId: "me", mode: "avatar" });
    await emit({ type: "broadcast", call: broadcast() });
    expect(result.current?.room).toBe("cohort-1-broadcast");

    mockCohort.id = "cohort-2";
    await rerender({});

    expect(result.current).toBeNull();
  });

  it("does not keep the last cohort's room when the new socket welcomes you", async () => {
    const { result, rerender } = await renderHook(() => useBroadcastCall());
    await emit({ type: "welcome", userId: "me", mode: "avatar" });
    await emit({ type: "broadcast", call: broadcast() });

    mockCohort.id = "cohort-2";
    await rerender({});
    await emit({ type: "welcome", userId: "me", mode: "avatar" });

    expect(result.current).toBeNull();
  });

  it("takes the broadcast room world sends on arrival", async () => {
    const { result } = await renderHook(() => useBroadcastCall());

    await emit({ type: "broadcast", call: broadcast() });

    expect(result.current?.room).toBe("cohort-1-broadcast");
  });

  it("keeps the room through a rejoin of the same avatar", async () => {
    const { result } = await renderHook(() => useBroadcastCall());
    await emit({ type: "welcome", userId: "me", mode: "avatar" });
    await emit({ type: "broadcast", call: broadcast() });

    await emit({ type: "welcome", userId: "me", mode: "avatar" });

    expect(result.current?.room).toBe("cohort-1-broadcast");
  });

  it("leaves it when the new socket only watches", async () => {
    const { result } = await renderHook(() => useBroadcastCall());
    await emit({ type: "welcome", userId: "me", mode: "avatar" });
    await emit({ type: "broadcast", call: broadcast() });

    await emit({ type: "welcome", userId: "me", mode: "watcher" });

    expect(result.current).toBeNull();
  });

  it.each(["watching", "replaced", "welcome"])(
    "leaves the broadcast room on %s",
    async (type) => {
      const { result } = await renderHook(() => useBroadcastCall());
      await emit({ type: "broadcast", call: broadcast() });

      await emit({ type, userId: "me", mode: "avatar" });

      expect(result.current).toBeNull();
    },
  );

  it.each(["idle", "refused", "replaced"])(
    "has no room while the socket is %s",
    async (status) => {
      const { result, rerender } = await renderHook(() => useBroadcastCall());
      await emit({ type: "broadcast", call: broadcast() });

      mockWs.status = status;
      await rerender({});

      expect(result.current).toBeNull();
    },
  );
});

describe("useBroadcastConnection", () => {
  type MockRoom = Room & {
    connect: jest.Mock;
    disconnect: jest.Mock;
    emit: (event: string) => void;
  };
  let room: MockRoom;

  beforeEach(() => {
    jest.useFakeTimers();
    jest.spyOn(console, "warn").mockImplementation(() => {});
    room = new Room() as MockRoom;
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  const advance = (ms: number) =>
    act(async () => {
      await jest.advanceTimersByTimeAsync(ms);
    });

  const join = (call: ReturnType<typeof broadcast> | null) =>
    renderHook(
      (props: { call: ReturnType<typeof broadcast> | null }) =>
        useBroadcastConnection(room, props.call),
      { initialProps: { call } },
    );

  const drop = () => act(() => room.emit(RoomEvent.Disconnected));

  it("joins as soon as world sends the room, publishing nothing", async () => {
    const call = broadcast();

    await join(call);
    await advance(0);

    expect(room.connect).toHaveBeenCalledWith(call.url, call.token, {
      autoSubscribe: true,
    });
  });

  it("stays in when fresh credentials come for the same room", async () => {
    const { rerender } = await join(broadcast());
    await advance(0);

    await rerender({ call: broadcast(2_000_000_100) });
    await advance(0);

    expect(room.connect).toHaveBeenCalledTimes(1);
    expect(room.disconnect).not.toHaveBeenCalled();
  });

  it("joins again when you're made an admin", async () => {
    const { rerender } = await join(broadcast());
    await advance(0);

    await rerender({ call: broadcast(2_000_000_000, true) });
    await advance(0);

    expect(room.connect).toHaveBeenCalledTimes(2);
  });

  it("tries again on its own after a failure, backing off", async () => {
    room.connect.mockRejectedValue(new Error("could not establish"));
    await join(broadcast());
    await advance(0);
    expect(room.connect).toHaveBeenCalledTimes(1);

    await advance(BROADCAST_RETRY_MS[0]);
    expect(room.connect).toHaveBeenCalledTimes(2);

    // A second failure in a row waits longer.
    await advance(BROADCAST_RETRY_MS[0]);
    expect(room.connect).toHaveBeenCalledTimes(2);
    await advance(BROADCAST_RETRY_MS[1] - BROADCAST_RETRY_MS[0]);
    expect(room.connect).toHaveBeenCalledTimes(3);
  });

  it("gets back in after losing the room", async () => {
    await join(broadcast());
    await advance(0);

    await drop();
    await advance(BROADCAST_RETRY_MS[0]);

    expect(room.connect).toHaveBeenCalledTimes(2);
  });

  it("waits for fresh credentials once the token can't get back in", async () => {
    const { rerender } = await join(broadcast(1));
    await advance(0);

    await drop();
    await advance(BROADCAST_RETRY_MS[0]);
    expect(mockWs.rejoin).toHaveBeenCalledTimes(1);
    // The old token isn't tried again while the next is on its way.
    await advance(BROADCAST_RETRY_MS[2]);
    expect(room.connect).toHaveBeenCalledTimes(1);

    const fresh = broadcast();
    await rerender({ call: fresh });
    await advance(0);
    expect(room.connect).toHaveBeenLastCalledWith(fresh.url, fresh.token, {
      autoSubscribe: true,
    });
  });

  it("leaves, and doesn't retry, when there's no room any more", async () => {
    const { rerender } = await join(broadcast());
    await advance(0);

    await rerender({ call: null });
    await drop();
    await advance(BROADCAST_RETRY_MS[2]);

    expect(room.disconnect).toHaveBeenCalled();
    expect(room.connect).toHaveBeenCalledTimes(1);
    expect(mockWs.rejoin).not.toHaveBeenCalled();
  });
});

describe("useAudioSession", () => {
  it("keeps the audio session open until the last room leaves", async () => {
    const space = await renderHook(() => useAudioSession());
    const broadcastRoom = await renderHook(() => useAudioSession());

    expect(AudioSession.startAudioSession).toHaveBeenCalledTimes(1);

    // Closing the space screen mustn't silence the broadcast.
    await space.unmount();
    expect(AudioSession.stopAudioSession).not.toHaveBeenCalled();

    await broadcastRoom.unmount();
    expect(AudioSession.stopAudioSession).toHaveBeenCalledTimes(1);
  });
});
