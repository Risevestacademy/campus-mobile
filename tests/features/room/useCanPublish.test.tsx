import { renderHook } from "@testing-library/react-native";

import { useCanPublish } from "../../../src/feature/room/hooks/useCanPublish";

const mockUseConnectionState = jest.fn();
let mockParticipant: { permissions?: { canPublish: boolean } };

jest.mock("@livekit/react-native", () => ({
  useConnectionState: () => mockUseConnectionState(),
  useLocalParticipant: () => ({ localParticipant: mockParticipant }),
}));

describe("useCanPublish", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockParticipant = {};
  });

  it("says no until the join says what you may do", async () => {
    const { result } = await renderHook(() => useCanPublish());

    expect(result.current).toBe(false);
  });

  it.each([true, false])("follows the grant: %s", async (canPublish) => {
    mockParticipant = { permissions: { canPublish } };

    const { result } = await renderHook(() => useCanPublish());

    expect(result.current).toBe(canPublish);
  });

  // LiveKit sets permissions without an event; the state change re-renders.
  it("watches the connection state", async () => {
    await renderHook(() => useCanPublish());

    expect(mockUseConnectionState).toHaveBeenCalled();
  });
});
