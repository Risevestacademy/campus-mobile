import { act, renderHook } from "@testing-library/react-native";

import { useMediaToggle } from "../../../src/feature/room/hooks/useMediaToggle";

const mockLocal = {
  localParticipant: {
    setCameraEnabled: jest.fn(),
    setMicrophoneEnabled: jest.fn(),
    permissions: { canPublish: true },
  },
  isCameraEnabled: false,
  isMicrophoneEnabled: false,
};

jest.mock("@livekit/react-native", () => ({
  useLocalParticipant: () => mockLocal,
  useConnectionState: () => "connected",
}));

describe.each([
  ["microphone", "setMicrophoneEnabled", "isMicrophoneEnabled"],
  ["camera", "setCameraEnabled", "isCameraEnabled"],
] as const)("useMediaToggle(%s)", (source, set, isEnabled) => {
  const device = mockLocal.localParticipant[set];

  beforeEach(() => {
    jest.resetAllMocks();
    mockLocal[isEnabled] = false;
  });

  it("switches it on and off", async () => {
    device.mockResolvedValue(undefined);
    const { result, rerender } = await renderHook(() => useMediaToggle(source));

    await act(async () => result.current.toggle());
    expect(device).toHaveBeenLastCalledWith(true);

    mockLocal[isEnabled] = true;
    await rerender({});
    expect(result.current.enabled).toBe(true);
    await act(async () => result.current.toggle());
    expect(device).toHaveBeenLastCalledWith(false);
    expect(result.current.permissionDenied).toBe(false);
  });

  it("flags a denied permission when switching it fails", async () => {
    jest.spyOn(console, "warn").mockImplementation(() => {});
    device.mockRejectedValue(new Error("denied"));
    const { result } = await renderHook(() => useMediaToggle(source));

    await act(async () => result.current.toggle());
    expect(result.current.permissionDenied).toBe(true);

    await act(async () => result.current.dismissPermissionDenied());
    expect(result.current.permissionDenied).toBe(false);
  });
});
