import { useKeepCallInBackground } from "@features/room/hooks/useKeepCallInBackground";
import { useBackgroundHoldStore } from "@store/backgroundHold";
import { renderHook } from "@testing-library/react-native";

let mockOthers: unknown[] = [];

jest.mock("@livekit/react-native", () => ({
  useRemoteParticipants: () => mockOthers,
}));

jest.mock("@store/world", () => ({
  useMySpace: () => ({ spaceKey: "library", name: "Library" }),
}));

jest.mock("@shared/lib/callKeepAlive", () => ({
  startCallKeepAlive: jest.fn(async () => true),
  stopCallKeepAlive: jest.fn(async () => {}),
}));

const notices = () =>
  useBackgroundHoldStore.getState().holds.map((h) => h.notice);

describe("useKeepCallInBackground", () => {
  beforeEach(() => {
    mockOthers = [];
  });

  it("lets the app go as usual when you're alone in the call", async () => {
    const { unmount } = await renderHook(() => useKeepCallInBackground());

    expect(notices()).toEqual([]);
    await unmount();
  });

  it("keeps the app running while others are in the call", async () => {
    mockOthers = [{ identity: "bo" }];
    const { unmount } = await renderHook(() => useKeepCallInBackground());

    expect(notices()).toEqual([{ title: "In a call", text: "Library" }]);

    // Leaving the call lets go.
    await unmount();
    expect(notices()).toEqual([]);
  });

  it("lets go once the others have left", async () => {
    mockOthers = [{ identity: "bo" }];
    const { rerender, unmount } = await renderHook(() =>
      useKeepCallInBackground(),
    );

    mockOthers = [];
    await rerender({});

    expect(notices()).toEqual([]);
    await unmount();
  });
});
