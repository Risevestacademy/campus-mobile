import { useFeedbackAttachments } from "@features/profile/hooks";
import { UploadError } from "@services/uploads";
import { act, renderHook } from "@testing-library/react-native";
import * as ImagePicker from "expo-image-picker";

const mockUpload = jest.fn();
const mockToastError = jest.fn();
let mockLimits: { maxAttachments: number; kinds: [] } | undefined;

jest.mock("expo-image-picker", () => ({
  launchImageLibraryAsync: jest.fn(),
}));

jest.mock("@shared/hooks/useUpload", () => ({
  useUpload: () => ({ upload: mockUpload }),
  useUploadLimits: () => ({ data: mockLimits }),
}));

jest.mock("@shared/components/atoms", () => ({
  toast: {
    success: jest.fn(),
    error: (...args: unknown[]) => mockToastError(...args),
  },
}));

const pick = ImagePicker.launchImageLibraryAsync as jest.Mock;

const asset = (name: string) => ({
  uri: `file:///photos/${name}`,
  fileName: name,
  mimeType: "image/png",
});

describe("useFeedbackAttachments", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockLimits = { maxAttachments: 3, kinds: [] };
  });

  it("uploads each picked screenshot and hands over the ids in order", async () => {
    pick.mockResolvedValue({
      canceled: false,
      assets: [asset("a.png"), asset("b.png")],
    });
    mockUpload
      .mockResolvedValueOnce({ mediaId: "media-a", attachBy: Infinity })
      .mockResolvedValueOnce({ mediaId: "media-b", attachBy: Infinity });
    const { result } = await renderHook(() => useFeedbackAttachments());

    await act(() => result.current.add());

    expect(pick).toHaveBeenCalledWith(
      expect.objectContaining({ selectionLimit: 3 }),
    );
    expect(result.current.items.map((item) => item.state)).toEqual([
      "ready",
      "ready",
    ]);
    let ids: string[] | null = null;
    await act(() => {
      ids = result.current.take();
    });
    expect(ids).toEqual(["media-a", "media-b"]);
  });

  it("only offers the room left", async () => {
    pick.mockResolvedValue({
      canceled: false,
      assets: [asset("a.png"), asset("b.png"), asset("c.png")],
    });
    mockUpload.mockResolvedValue({ mediaId: "m", attachBy: Infinity });
    const { result } = await renderHook(() => useFeedbackAttachments());

    await act(() => result.current.add());

    expect(result.current.items).toHaveLength(3);
    expect(result.current.canAdd).toBe(false);
  });

  it("marks one that didn't upload, and says why", async () => {
    pick.mockResolvedValue({ canceled: false, assets: [asset("big.png")] });
    mockUpload.mockRejectedValue(
      new UploadError("too_large", "Files here can be up to 10 MB."),
    );
    const { result } = await renderHook(() => useFeedbackAttachments());

    await act(() => result.current.add());

    expect(result.current.items[0]?.state).toBe("failed");
    expect(mockToastError).toHaveBeenCalledWith(
      "Files here can be up to 10 MB.",
      "Screenshot not added",
    );
  });

  it("won't send screenshots past the 30-minute window", async () => {
    pick.mockResolvedValue({ canceled: false, assets: [asset("old.png")] });
    mockUpload.mockResolvedValue({ mediaId: "media-old", attachBy: 1_000 });
    const { result } = await renderHook(() => useFeedbackAttachments());
    await act(() => result.current.add());

    let ids: string[] | null = [];
    await act(() => {
      ids = result.current.take(2_000);
    });

    expect(ids).toBeNull();
    expect(result.current.items[0]?.state).toBe("expired");
  });

  it("keeps refusing to send while an expired one is still listed", async () => {
    pick.mockResolvedValue({
      canceled: false,
      assets: [asset("old.png"), asset("new.png")],
    });
    mockUpload
      .mockResolvedValueOnce({ mediaId: "media-old", attachBy: 1_000 })
      .mockResolvedValueOnce({ mediaId: "media-new", attachBy: Infinity });
    const { result } = await renderHook(() => useFeedbackAttachments());
    await act(() => result.current.add());

    await act(() => {
      result.current.take(2_000);
    });
    let ids: string[] | null = [];
    await act(() => {
      ids = result.current.take(2_000);
    });

    expect(ids).toBeNull();
    expect(result.current.blocked).toBe(true);
  });

  it("won't send without one that failed until it's removed", async () => {
    pick.mockResolvedValue({
      canceled: false,
      assets: [asset("a.png"), asset("b.png")],
    });
    mockUpload
      .mockResolvedValueOnce({ mediaId: "media-a", attachBy: Infinity })
      .mockRejectedValueOnce(new Error("network"));
    const { result } = await renderHook(() => useFeedbackAttachments());
    await act(() => result.current.add());

    expect(result.current.blocked).toBe(true);
    let ids: string[] | null = [];
    await act(() => {
      ids = result.current.take();
    });
    expect(ids).toBeNull();

    await act(() => result.current.remove(result.current.items[1]!.key));
    await act(() => {
      ids = result.current.take();
    });
    expect(result.current.blocked).toBe(false);
    expect(ids).toEqual(["media-a"]);
  });

  it("opens one picker at a time, so a quick second tap can't go over", async () => {
    let choose: (value: unknown) => void = () => {};
    pick.mockReturnValue(
      new Promise((resolve) => {
        choose = resolve;
      }),
    );
    mockUpload.mockResolvedValue({ mediaId: "m", attachBy: Infinity });
    const { result } = await renderHook(() => useFeedbackAttachments());

    await act(async () => {
      const first = result.current.add();
      const second = result.current.add();
      choose({
        canceled: false,
        assets: [asset("a.png"), asset("b.png"), asset("c.png")],
      });
      await Promise.all([first, second]);
    });

    expect(pick).toHaveBeenCalledTimes(1);
    expect(result.current.items).toHaveLength(3);
  });

  it("can't add until the limits are known", async () => {
    mockLimits = undefined;
    const { result } = await renderHook(() => useFeedbackAttachments());

    expect(result.current.canAdd).toBe(false);
    await act(() => result.current.add());
    expect(pick).not.toHaveBeenCalled();
  });

  it("says so when the photo library can't be opened", async () => {
    pick.mockRejectedValue(new Error("no activity"));
    const { result } = await renderHook(() => useFeedbackAttachments());

    await act(() => result.current.add());

    expect(result.current.items).toEqual([]);
    expect(mockToastError).toHaveBeenCalledWith(
      "Your photos couldn't be opened. Try again.",
      "Screenshot not added",
    );
  });

  it("drops a removed screenshot", async () => {
    pick.mockResolvedValue({ canceled: false, assets: [asset("a.png")] });
    mockUpload.mockResolvedValue({ mediaId: "media-a", attachBy: Infinity });
    const { result } = await renderHook(() => useFeedbackAttachments());
    await act(() => result.current.add());

    await act(() => result.current.remove(result.current.items[0]!.key));

    expect(result.current.items).toEqual([]);
  });
});
