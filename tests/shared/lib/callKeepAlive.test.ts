import { PermissionsAndroid, Platform } from "react-native";

type Lib = typeof import("@shared/lib/callKeepAlive");

const mockNative = {
  start: jest.fn<Promise<boolean>, [string, string]>(),
  stop: jest.fn<Promise<void>, []>(),
};
const mockCheck = jest.fn<Promise<boolean>, [string]>();
const mockRequest = jest.fn<Promise<string>, [string]>();

/**
 * A fresh copy of the module: with or without the native side, on iOS or
 * an Android version.
 */
function load({
  native = true,
  os = "android",
  version = 34,
}: { native?: boolean; os?: string; version?: number } = {}): Lib {
  let lib: Lib | undefined;
  jest.isolateModules(() => {
    jest.doMock("expo", () => ({
      requireOptionalNativeModule: () => (native ? mockNative : null),
    }));
    // A fresh copy per case, with its own mocks; isolateModules needs require.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    lib = require("@shared/lib/callKeepAlive");
  });
  // React Native loads Platform and PermissionsAndroid lazily, when they're
  // first used: after the isolated load, from the usual registry. So that's
  // where they're overridden, rather than mocking the whole module (a stub
  // of it leaves Expo logging after the test).
  jest.replaceProperty(Platform, "OS", os as typeof Platform.OS);
  jest.spyOn(Platform, "Version", "get").mockReturnValue(version);
  jest
    .spyOn(PermissionsAndroid, "check")
    .mockImplementation((permission) => mockCheck(permission));
  jest
    .spyOn(PermissionsAndroid, "request")
    .mockImplementation(
      (permission) =>
        mockRequest(permission) as ReturnType<
          typeof PermissionsAndroid.request
        >,
    );
  return lib!;
}

describe("callKeepAlive", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockNative.start.mockResolvedValue(true);
    mockNative.stop.mockResolvedValue();
    mockCheck.mockResolvedValue(true);
    mockRequest.mockResolvedValue("granted");
  });

  it("does nothing where the native module is missing, as on iOS", async () => {
    const lib = load({ native: false, os: "ios" });

    await expect(lib.startCallKeepAlive("In a call", "Library")).resolves.toBe(
      false,
    );
    await expect(lib.stopCallKeepAlive()).resolves.toBeUndefined();
    expect(mockNative.start).not.toHaveBeenCalled();
  });

  it("passes on whether Android let it start", async () => {
    mockNative.start.mockResolvedValue(false);
    const lib = load();

    await expect(lib.startCallKeepAlive("In a call", "Library")).resolves.toBe(
      false,
    );
    expect(mockNative.start).toHaveBeenCalledWith("In a call", "Library");
  });

  it("resolves false when the native side throws", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    mockNative.start.mockRejectedValue(new Error("boom"));
    const lib = load();

    await expect(lib.startCallKeepAlive("In a call", "Library")).resolves.toBe(
      false,
    );
    warn.mockRestore();
  });

  it("swallows a failure to stop", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    mockNative.stop.mockRejectedValue(new Error("boom"));
    const lib = load();

    await expect(lib.stopCallKeepAlive()).resolves.toBeUndefined();
    warn.mockRestore();
  });

  it("asks for notifications after starting, and shows it again once granted", async () => {
    mockCheck.mockResolvedValue(false);
    const lib = load({ version: 33 });

    await lib.startCallKeepAlive("In a call", "Library");

    expect(mockRequest).toHaveBeenCalledWith(
      "android.permission.POST_NOTIFICATIONS",
    );
    expect(mockNative.start).toHaveBeenCalledTimes(2);
  });

  it("asks only once per launch", async () => {
    mockCheck.mockResolvedValue(false);
    mockRequest.mockResolvedValue("denied");
    const lib = load({ version: 33 });

    await lib.startCallKeepAlive("In a call", "Library");
    await lib.startCallKeepAlive("In a call", "Studio");

    expect(mockRequest).toHaveBeenCalledTimes(1);
    expect(mockNative.start).toHaveBeenCalledTimes(2);
  });

  it("doesn't ask before Android 13, where nothing is needed", async () => {
    const lib = load({ version: 32 });

    await lib.startCallKeepAlive("In a call", "Library");

    expect(mockCheck).not.toHaveBeenCalled();
    expect(mockRequest).not.toHaveBeenCalled();
  });
});
