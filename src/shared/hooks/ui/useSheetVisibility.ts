import type { BottomSheetModal } from "@gorhom/bottom-sheet";
import React from "react";

/**
 * A ref for a bottom sheet that shows while `visible` is true, for sheets
 * opened by state rather than by a press.
 */
export function useSheetVisibility(visible: boolean) {
  const ref = React.useRef<BottomSheetModal>(null);

  React.useEffect(() => {
    if (visible) ref.current?.present();
    else ref.current?.dismiss();
  }, [visible]);

  return ref;
}
