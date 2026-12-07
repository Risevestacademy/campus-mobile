import { useSheetVisibility } from "@shared/hooks/ui/useSheetVisibility";
import { act, renderHook } from "@testing-library/react-native";

describe("useSheetVisibility", () => {
  const modal = { present: jest.fn(), dismiss: jest.fn() };
  const onDismiss = jest.fn();

  beforeEach(() => jest.clearAllMocks());

  /** Starts hidden, with `modal` standing in for the mounted sheet. */
  async function mount() {
    const hook = await renderHook(
      ({ visible }: { visible: boolean }) =>
        useSheetVisibility(visible, onDismiss),
      { initialProps: { visible: false } },
    );
    hook.result.current.ref.current = modal as never;
    return hook;
  }

  it("shows and hides the sheet", async () => {
    const { rerender } = await mount();

    await rerender({ visible: true });
    expect(modal.present).toHaveBeenCalledTimes(1);

    await rerender({ visible: false });
    expect(modal.dismiss).toHaveBeenCalledTimes(1);
  });

  it("never dismisses a sheet that was closed by hand", async () => {
    const { result, rerender } = await mount();
    await rerender({ visible: true });

    await act(() => result.current.onDismiss());
    await rerender({ visible: false });

    expect(onDismiss).toHaveBeenCalled();
    expect(modal.dismiss).not.toHaveBeenCalled();
  });
});
