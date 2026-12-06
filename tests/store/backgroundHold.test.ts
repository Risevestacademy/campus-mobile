import {
  type HoldNotice,
  isHeldInBackground,
  useBackgroundHoldStore,
} from "@store/backgroundHold";

const mockStart = jest.fn<Promise<boolean>, [string, string]>(async () => true);
const mockStop = jest.fn(async () => {});

jest.mock("@shared/lib/callKeepAlive", () => ({
  startCallKeepAlive: (title: string, text: string) => mockStart(title, text),
  stopCallKeepAlive: () => mockStop(),
}));

const notice = (overrides: Partial<HoldNotice> = {}): HoldNotice => ({
  title: "In a call",
  text: "Library",
  microphone: false,
  ...overrides,
});

const hold = (overrides?: Partial<HoldNotice>) =>
  useBackgroundHoldStore.getState().hold(notice(overrides));

describe("background holds", () => {
  beforeEach(() => {
    useBackgroundHoldStore.setState({ holds: [], shown: null });
    mockStart.mockClear().mockResolvedValue(true);
    mockStop.mockClear();
  });

  it("stops a service left over from before the app's JS started", async () => {
    await jest.isolateModulesAsync(async () => {
      await import("@store/backgroundHold");
    });

    expect(mockStop).toHaveBeenCalledTimes(1);
  });

  it("runs the service from the first hold to the last release", () => {
    expect(isHeldInBackground()).toBe(false);

    const first = hold();
    const second = hold();

    expect(isHeldInBackground()).toBe(true);
    expect(mockStart).toHaveBeenCalledTimes(1);
    expect(mockStart).toHaveBeenCalledWith("In a call", "Library");

    first.release();
    expect(mockStop).not.toHaveBeenCalled();

    second.release();
    expect(isHeldInBackground()).toBe(false);
    expect(mockStop).toHaveBeenCalledTimes(1);
  });

  it("updates the notification in place, without letting go", () => {
    const current = hold();

    current.update(notice({ text: "Studio" }));

    expect(isHeldInBackground()).toBe(true);
    expect(mockStop).not.toHaveBeenCalled();
    expect(mockStart).toHaveBeenLastCalledWith("In a call", "Studio");
    current.release();
  });

  it("restarts the service when the microphone turns on", () => {
    const current = hold({ microphone: false });

    current.update(notice({ microphone: true }));

    expect(mockStart).toHaveBeenCalledTimes(2);
    current.release();
  });

  it("shows the oldest hold's notice, then the next one's", () => {
    const library = hold({ text: "Library" });
    const studio = hold({ text: "Studio" });

    library.release();

    expect(mockStart).toHaveBeenLastCalledWith("In a call", "Studio");
    studio.release();
  });

  it("tries again after Android refused to start it", async () => {
    mockStart.mockResolvedValueOnce(false);
    const current = hold();
    await Promise.resolve();

    current.update(notice());

    expect(mockStart).toHaveBeenCalledTimes(2);
    current.release();
  });

  it("releasing twice does nothing more", () => {
    const current = hold();

    current.release();
    current.release();

    expect(mockStop).toHaveBeenCalledTimes(1);
  });
});
