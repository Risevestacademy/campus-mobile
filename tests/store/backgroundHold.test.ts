import {
  isHeldInBackground,
  useBackgroundHoldStore,
} from "@store/backgroundHold";

const mockStart = jest.fn<Promise<boolean>, [string, string]>(async () => true);
const mockStop = jest.fn(async () => {});

jest.mock("@shared/lib/callKeepAlive", () => ({
  startCallKeepAlive: (title: string, text: string) => mockStart(title, text),
  stopCallKeepAlive: () => mockStop(),
}));

const hold = (title: string, text: string) =>
  useBackgroundHoldStore.getState().hold({ title, text });

describe("background holds", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("runs the service from the first hold to the last release", () => {
    expect(isHeldInBackground()).toBe(false);

    const first = hold("In a call", "Library");
    const second = hold("In a call", "Library");

    expect(isHeldInBackground()).toBe(true);
    expect(mockStart).toHaveBeenCalledTimes(1);
    expect(mockStart).toHaveBeenCalledWith("In a call", "Library");

    first();
    expect(mockStop).not.toHaveBeenCalled();

    second();
    expect(isHeldInBackground()).toBe(false);
    expect(mockStop).toHaveBeenCalledTimes(1);
  });

  it("updates the notification when what it says changes", () => {
    const library = hold("In a call", "Library");
    const studio = hold("In a call", "Studio");

    // The oldest hold's notice shows; letting it go shows the next.
    library();

    expect(mockStart).toHaveBeenLastCalledWith("In a call", "Studio");
    expect(mockStart).toHaveBeenCalledTimes(2);
    studio();
  });

  it("releasing twice does nothing more", () => {
    const release = hold("In a call", "Library");

    release();
    release();

    expect(mockStop).toHaveBeenCalledTimes(1);
  });
});
