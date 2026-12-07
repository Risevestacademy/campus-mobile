import { useKeepCallInBackground } from "@features/room/hooks/useKeepCallInBackground";
import { useBackgroundHoldStore } from "@store/backgroundHold";
import { renderHook } from "@testing-library/react-native";

let mockOthers: unknown[] = [];
let mockMicOn = false;
let mockSpace = { spaceKey: "library", name: "Library" };

jest.mock("@livekit/react-native", () => ({
  useRemoteParticipants: () => mockOthers,
  useLocalParticipant: () => ({ isMicrophoneEnabled: mockMicOn }),
}));

jest.mock("@store/world", () => ({
  useMySpace: () => mockSpace,
}));

jest.mock("@shared/lib/callKeepAlive", () => ({
  startCallKeepAlive: jest.fn(async () => true),
  stopCallKeepAlive: jest.fn(async () => {}),
}));

const holds = () => useBackgroundHoldStore.getState().holds;
const notices = () => holds().map((h) => h.notice);

describe("useKeepCallInBackground", () => {
  beforeEach(() => {
    mockOthers = [];
    mockMicOn = false;
    mockSpace = { spaceKey: "library", name: "Library" };
  });

  it("lets the app go as usual when you're alone in the call", async () => {
    const { unmount } = await renderHook(() => useKeepCallInBackground());

    expect(notices()).toEqual([]);
    await unmount();
  });

  it("keeps the app running while others are in the call", async () => {
    mockOthers = [{ identity: "bo" }];
    const { unmount } = await renderHook(() => useKeepCallInBackground());

    expect(notices()).toEqual([
      { title: "In a call", text: "Library", microphone: false },
    ]);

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

  it("says when the microphone comes on, keeping the same hold", async () => {
    mockOthers = [{ identity: "bo" }];
    const { rerender, unmount } = await renderHook(() =>
      useKeepCallInBackground(),
    );
    const id = holds()[0]?.id;

    mockMicOn = true;
    await rerender({});

    expect(holds()).toEqual([
      { id, notice: { title: "In a call", text: "Library", microphone: true } },
    ]);
    await unmount();
  });

  it("renames the notification in place when you walk into another space", async () => {
    mockOthers = [{ identity: "bo" }];
    const { rerender, unmount } = await renderHook(() =>
      useKeepCallInBackground(),
    );
    const id = holds()[0]?.id;

    mockSpace = { spaceKey: "studio", name: "Studio" };
    await rerender({});

    expect(holds()).toHaveLength(1);
    expect(holds()[0]).toEqual({
      id,
      notice: { title: "In a call", text: "Studio", microphone: false },
    });
    await unmount();
  });
});
