import { useMinuteClock } from "@features/campus/hooks/useHappeningNow";
import { act, renderHook } from "@testing-library/react-native";

describe("useMinuteClock", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-12-07T09:59:45Z"));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("moves on at the start of the next minute, not a minute after opening", async () => {
    const { result } = await renderHook(() => useMinuteClock());
    const opened = result.current;

    await act(async () => {
      jest.advanceTimersByTime(14_000);
    });
    expect(result.current).toBe(opened);

    await act(async () => {
      jest.advanceTimersByTime(1_000);
    });
    expect(new Date(result.current).toISOString()).toBe(
      "2026-12-07T10:00:00.000Z",
    );
  });

  it("keeps ticking on each minute after that", async () => {
    const { result } = await renderHook(() => useMinuteClock());

    await act(async () => {
      jest.advanceTimersByTime(15_000 + 60_000);
    });

    expect(new Date(result.current).toISOString()).toBe(
      "2026-12-07T10:01:00.000Z",
    );
  });
});
