import { act, renderHook } from "@testing-library/react-native";

import {
  joinDeadline,
  useSpaceCall,
} from "../../../src/feature/room/hooks/useSpaceCall";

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

/** A JWT whose payload is `claims`; the signature is never checked. */
function jwt(claims: object) {
  const payload = btoa(JSON.stringify(claims))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  return `header.${payload}.signature`;
}

const call = (room: string) => ({
  url: "wss://media.example",
  room,
  token: jwt({ exp: 2_000_000_000 }),
  hearing: "room" as const,
  audibleRadius: 0,
  subscribeRadius: 0,
});

async function arrive() {
  const hook = await renderHook(() => useSpaceCall());
  await emit({ type: "welcome", userId: "me", mode: "avatar" });
  await emit({ type: "call", call: call("library") });
  return hook;
}

describe("useSpaceCall", () => {
  beforeEach(() => {
    mockListeners.clear();
    mockCohort.id = "cohort-1";
    mockWs.status = "open";
    jest.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("drops the call at once when another cohort is chosen", async () => {
    const { result, rerender } = await arrive();
    expect(result.current.call?.room).toBe("library");

    mockCohort.id = "cohort-2";
    await rerender({});

    expect(result.current.call).toBeNull();
    expect(result.current.inSync).toBe(false);
    expect(result.current.nearbyUserIds).toEqual([]);
  });

  it("does not carry the last cohort's call onto the new cohort's socket", async () => {
    const { result, rerender } = await arrive();
    mockCohort.id = "cohort-2";
    await rerender({});

    await emit({ type: "welcome", userId: "me", mode: "avatar" });
    expect(result.current.call).toBeNull();

    await emit({ type: "call", call: call("studio") });
    expect(result.current.call?.room).toBe("studio");
    expect(result.current.inSync).toBe(true);
  });

  it("is in sync with the call world sends on arrival", async () => {
    const { result } = await arrive();

    expect(result.current.call?.room).toBe("library");
    expect(result.current.inSync).toBe(true);
    expect(result.current.joinBy).toBe(2_000_000_000_000);
  });

  it("isn't in sync after you step, until the new space's call comes", async () => {
    const { result } = await arrive();

    await emit({ type: "spaceChanged", userId: "me", spaceKey: "studio" });
    expect(result.current.inSync).toBe(false);

    await emit({ type: "call", call: call("studio") });
    expect(result.current.call?.room).toBe("studio");
    expect(result.current.inSync).toBe(true);
  });

  it("pairs a call that comes before its step", async () => {
    const { result } = await arrive();

    await emit({ type: "call", call: call("studio") });
    expect(result.current.inSync).toBe(false);

    await emit({ type: "spaceChanged", userId: "me", spaceKey: "studio" });
    expect(result.current.inSync).toBe(true);
  });

  it("notes when somebody first comes within earshot of this call", async () => {
    const { result } = await arrive();
    expect(result.current.heard).toBe(false);

    await emit({ type: "nearby", userIds: ["ada"] });
    expect(result.current.heard).toBe(true);

    // Stays heard as people step out of range: no connect, disconnect churn.
    await emit({ type: "nearby", userIds: [] });
    expect(result.current.heard).toBe(true);
  });

  it("starts unheard in the next space", async () => {
    const { result } = await arrive();
    await emit({ type: "nearby", userIds: ["ada"] });

    await emit({ type: "spaceChanged", userId: "me", spaceKey: "studio" });
    await emit({ type: "call", call: call("studio") });

    expect(result.current.heard).toBe(false);
  });

  it("counts a nearby that came before its call", async () => {
    const { result } = await arrive();
    await emit({ type: "spaceChanged", userId: "me", spaceKey: "studio" });

    await emit({ type: "nearby", userIds: ["ada"] });
    await emit({ type: "call", call: call("studio") });

    expect(result.current.heard).toBe(true);
  });

  it("ignores somebody else stepping", async () => {
    const { result } = await arrive();

    await emit({ type: "spaceChanged", userId: "ada", spaceKey: "studio" });

    expect(result.current.inSync).toBe(true);
  });

  it.each(["watching", "replaced"])(
    "drops the call on %s: only the device standing for you is in it",
    async (type) => {
      const { result } = await arrive();

      await emit({ type });

      expect(result.current.call).toBeNull();
      expect(result.current.inSync).toBe(false);
    },
  );

  it.each(["idle", "refused", "replaced"])(
    "drops the call when the socket is %s",
    async (status) => {
      const { result, rerender } = await arrive();

      mockWs.status = status;
      await rerender({});

      expect(result.current.call).toBeNull();
    },
  );

  it("keeps the call through a rejoin, until world sends the next", async () => {
    const { result } = await arrive();
    await emit({ type: "nearby", userIds: ["ada"] });

    await emit({ type: "welcome", userId: "me", mode: "avatar" });
    expect(result.current.call?.room).toBe("library");
    expect(result.current.inSync).toBe(true);

    await emit({ type: "call", call: call("library") });
    expect(result.current.inSync).toBe(true);
    // Heard before the rejoin still counts: no disconnect in between.
    expect(result.current.heard).toBe(true);
  });

  it("isn't in sync if you step before the new socket's call", async () => {
    const { result } = await arrive();
    await emit({ type: "welcome", userId: "me", mode: "avatar" });

    await emit({ type: "spaceChanged", userId: "me", spaceKey: "studio" });

    expect(result.current.inSync).toBe(false);
  });

  it.each([
    ["only watches", { userId: "me", mode: "watcher" }],
    ["is somebody else's", { userId: "bo", mode: "avatar" }],
  ])("drops the call when the new socket %s", async (_, welcome) => {
    const { result } = await arrive();

    await emit({ type: "welcome", ...welcome });

    expect(result.current.call).toBeNull();
  });

  it("forgets the call once the socket is gone for good", async () => {
    const { result, rerender } = await arrive();
    mockWs.status = "idle";
    await rerender({});

    mockWs.status = "connecting";
    await rerender({});

    expect(result.current.call).toBeNull();
  });

  it("asks world for fresh credentials by rejoining", async () => {
    const { result } = await arrive();

    result.current.refresh();

    expect(mockWs.rejoin).toHaveBeenCalled();
  });
});

describe("joinDeadline", () => {
  it("reads the token's expiry", () => {
    expect(joinDeadline(jwt({ exp: 1_700_000_000 }))).toBe(1_700_000_000_000);
  });

  it("allows the protocol's ten minutes when the token doesn't say", () => {
    expect(joinDeadline("not-a-jwt", 1_000)).toBe(1_000 + 10 * 60_000);
  });
});
