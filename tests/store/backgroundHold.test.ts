import {
  type HoldNotice,
  isHeldInBackground,
  useBackgroundHoldStore,
} from "@store/backgroundHold";

// Made in the factory: the store calls stop as it loads, before this file's
// own variables exist.
jest.mock("@shared/lib/callKeepAlive", () => ({
  startCallKeepAlive: jest.fn(async () => true),
  stopCallKeepAlive: jest.fn(async () => {}),
}));

type CallKeepAlive = typeof import("@shared/lib/callKeepAlive");
const keepAlive = () =>
  jest.requireMock<{
    startCallKeepAlive: jest.MockedFunction<
      CallKeepAlive["startCallKeepAlive"]
    >;
    stopCallKeepAlive: jest.MockedFunction<CallKeepAlive["stopCallKeepAlive"]>;
  }>("@shared/lib/callKeepAlive");
const mockStart = keepAlive().startCallKeepAlive;
const mockStop = keepAlive().stopCallKeepAlive;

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

  it("stops a service left over from before the app's JS started", () => {
    let stopped = 0;
    jest.isolateModules(() => {
      // A fresh store, as at launch; isolateModules needs require.
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      require("@store/backgroundHold");
      stopped = keepAlive().stopCallKeepAlive.mock.calls.length;
    });

    expect(stopped).toBe(1);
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
