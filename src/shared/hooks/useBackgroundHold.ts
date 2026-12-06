import {
  type HoldHandle,
  type HoldNotice,
  useBackgroundHoldStore,
} from "@store/backgroundHold";
import React from "react";

/**
 * Keeps the app, and its world socket, running in the background while
 * mounted with a notice; pass null to let go. On Android the notice is the
 * ongoing notification that says why. A new notice updates it in place, so
 * changing the text never lets go in between.
 */
export function useBackgroundHold(notice: HoldNotice | null) {
  const hold = useBackgroundHoldStore((state) => state.hold);
  const handle = React.useRef<HoldHandle | null>(null);
  const currentNotice = React.useEffectEvent(() => notice);
  const active = notice !== null;
  const title = notice?.title;
  const text = notice?.text;
  const microphone = notice?.microphone;

  React.useEffect(() => {
    const first = currentNotice();
    if (!active || !first) return;
    const current = hold(first);
    handle.current = current;
    return () => {
      current.release();
      handle.current = null;
    };
  }, [hold, active]);

  React.useEffect(() => {
    if (title === undefined || text === undefined || microphone === undefined)
      return;
    handle.current?.update({ title, text, microphone });
  }, [title, text, microphone]);
}
