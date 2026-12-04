import { type HoldNotice, useBackgroundHoldStore } from "@store/backgroundHold";
import React from "react";

/**
 * Keeps the app, and its world socket, running in the background while
 * mounted with a notice; pass null to let go. On Android the notice is the
 * ongoing notification that says why.
 */
export function useBackgroundHold(notice: HoldNotice | null) {
  const hold = useBackgroundHoldStore((state) => state.hold);
  const title = notice?.title;
  const text = notice?.text;

  React.useEffect(() => {
    if (title === undefined || text === undefined) return;
    return hold({ title, text });
  }, [hold, title, text]);
}
