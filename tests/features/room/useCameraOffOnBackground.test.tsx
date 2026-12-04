import { act, renderHook } from "@testing-library/react-native";
import { Room, RoomEvent } from "livekit-client";
import { AppState, type AppStateStatus } from "react-native";

import { useCameraOffOnBackground } from "../../../src/feature/room/hooks/useCameraOffOnBackground";

const localParticipant = {
  isCameraEnabled: true,
  setCameraEnabled: jest.fn(() => Promise.resolve()),
  setMicrophoneEnabled: jest.fn(() => Promise.resolve()),
};

describe("useCameraOffOnBackground", () => {
  let room: Room & { emit: (event: string, ...args: unknown[]) => void };
  let change: (state: AppStateStatus) => void;
  const remove = jest.fn();
  // jest's AppState mock doesn't model currentState as a plain string.
  const appState = AppState as { currentState: unknown };
  const initialState = appState.currentState;

  beforeEach(() => {
    jest.clearAllMocks();
    localParticipant.isCameraEnabled = true;
    room = Object.assign(new Room(), { localParticipant }) as never;
    jest
      .spyOn(AppState, "addEventListener")
      .mockImplementation((_, listener) => {
        change = (state) => {
          appState.currentState = state;
          listener(state);
        };
        return { remove } as never;
      });
  });

  afterEach(() => {
    appState.currentState = initialState;
    jest.restoreAllMocks();
  });

  const publish = (source: string) =>
    act(() => room.emit(RoomEvent.LocalTrackPublished, { source }));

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

  it("doesn't undo the tap that opened a permission dialog", async () => {
    localParticipant.isCameraEnabled = false;
    await renderHook(() => useCameraOffOnBackground(room));

    await act(() => change("background"));
    await act(() => change("active"));
    await publish("camera");

    expect(localParticipant.setCameraEnabled).not.toHaveBeenCalled();
  });

  it("switches off a camera that publishes with the app still away", async () => {
    localParticipant.isCameraEnabled = false;
    await renderHook(() => useCameraOffOnBackground(room));
    await act(() => change("background"));

    await publish("microphone");
    expect(localParticipant.setCameraEnabled).not.toHaveBeenCalled();

    await publish("camera");
    expect(localParticipant.setCameraEnabled).toHaveBeenCalledWith(false);
  });

  it("stops listening when the call host goes", async () => {
    const { unmount } = await renderHook(() => useCameraOffOnBackground(room));

    await unmount();
    appState.currentState = "background";
    await publish("camera");

    expect(remove).toHaveBeenCalled();
    expect(localParticipant.setCameraEnabled).not.toHaveBeenCalled();
  });
});
