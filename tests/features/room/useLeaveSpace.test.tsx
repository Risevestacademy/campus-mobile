import { act, renderHook } from "@testing-library/react-native";

import { useCameraOffOnBlur } from "../../../src/feature/room/hooks/useCameraOffOnBlur";
import { useLeaveSpace } from "../../../src/feature/room/hooks/useLeaveSpace";

const mockBack = jest.fn();
/** What the screen asked to run when it loses focus. */
let mockBlur: (() => void) | undefined;

jest.mock("expo-router", () => ({
  useRouter: () => ({ back: mockBack }),
  useFocusEffect: (effect: () => () => void) => {
    mockBlur = effect();
  },
}));

const mockLocal = {
  setCameraEnabled: jest.fn(() => Promise.resolve()),
  setMicrophoneEnabled: jest.fn(() => Promise.resolve()),
};

jest.mock("@livekit/react-native", () => ({
  useLocalParticipant: () => ({ localParticipant: mockLocal }),
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockBlur = undefined;
});

describe("useLeaveSpace", () => {
  it("switches your microphone and camera off, then goes back", async () => {
    const { result } = await renderHook(() => useLeaveSpace());

    await act(() => result.current());

    expect(mockLocal.setMicrophoneEnabled).toHaveBeenCalledWith(false);
    expect(mockLocal.setCameraEnabled).toHaveBeenCalledWith(false);
    expect(mockBack).toHaveBeenCalled();
  });
});

describe("useCameraOffOnBlur", () => {
  it("switches the camera off on leaving the screen, but not the mic", async () => {
    await renderHook(() => useCameraOffOnBlur());
    expect(mockLocal.setCameraEnabled).not.toHaveBeenCalled();

    await act(() => mockBlur?.());

    expect(mockLocal.setCameraEnabled).toHaveBeenCalledWith(false);
    expect(mockLocal.setMicrophoneEnabled).not.toHaveBeenCalled();
  });
});
