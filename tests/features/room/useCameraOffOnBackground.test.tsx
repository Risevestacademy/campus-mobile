import { act, renderHook } from "@testing-library/react-native";
import type { Room } from "livekit-client";
import { AppState, type AppStateStatus } from "react-native";

import { useCameraOffOnBackground } from "../../../src/feature/room/hooks/useCameraOffOnBackground";

const localParticipant = {
  setCameraEnabled: jest.fn(() => Promise.resolve()),
  setMicrophoneEnabled: jest.fn(() => Promise.resolve()),
};
const room = { localParticipant } as unknown as Room;

describe("useCameraOffOnBackground", () => {
  let change: (state: AppStateStatus) => void;
  const remove = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    jest
      .spyOn(AppState, "addEventListener")
      .mockImplementation((_, listener) => {
        change = listener;
        return { remove } as never;
      });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("switches the camera off in the background, leaving the mic", async () => {
    await renderHook(() => useCameraOffOnBackground(room));

    await act(() => change("background"));

    expect(localParticipant.setCameraEnabled).toHaveBeenCalledWith(false);
    expect(localParticipant.setMicrophoneEnabled).not.toHaveBeenCalled();
  });

  it("never switches it back on", async () => {
    await renderHook(() => useCameraOffOnBackground(room));

    await act(() => change("background"));
    await act(() => change("active"));

    expect(localParticipant.setCameraEnabled).toHaveBeenCalledTimes(1);
  });

  it("leaves it alone while the app is only inactive", async () => {
    await renderHook(() => useCameraOffOnBackground(room));

    await act(() => change("inactive"));

    expect(localParticipant.setCameraEnabled).not.toHaveBeenCalled();
  });

  it("stops listening when the call host goes", async () => {
    const { unmount } = await renderHook(() => useCameraOffOnBackground(room));

    await unmount();

    expect(remove).toHaveBeenCalled();
  });
});
