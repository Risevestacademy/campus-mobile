import type { BottomSheetModal } from "@gorhom/bottom-sheet";
import React from "react";

/**
 * Drives a bottom sheet that shows while `visible` is true, for sheets opened
 * by state rather than by a press. Give the sheet both `ref` and `onDismiss`.
 *
 * gorhom gets stuck "dismissing" if dismiss() is called on a modal that isn't
 * showing (never presented, or already closed by a swipe or the back button,
 * which reports through `onDismiss`), and the next present() then never shows
 * it. So only a sheet this presented, and nobody closed, is dismissed.
 */
export function useSheetVisibility(visible: boolean, onDismiss: () => void) {
  const ref = React.useRef<BottomSheetModal>(null);
  const presented = React.useRef(false);

  React.useEffect(() => {
    if (visible) {
      presented.current = true;
      ref.current?.present();
    } else if (presented.current) {
      presented.current = false;
      ref.current?.dismiss();
    }
  }, [visible]);

  const dismissed = React.useCallback(() => {
    presented.current = false;
    onDismiss();
  }, [onDismiss]);

  return { ref, onDismiss: dismissed };
}
