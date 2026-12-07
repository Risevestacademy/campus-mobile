import React from "react";

import { useEntryRequestStore } from "../store/entryRequest";

/**
 * Calls `onGone` when the request for `spaceKey` goes away: you walked in
 * after a yes, or it was withdrawn. Not before it existed.
 */
export function useWhenRequestGone(spaceKey: string, onGone: () => void) {
  const gone = React.useEffectEvent(onGone);

  React.useEffect(
    () =>
      useEntryRequestStore.subscribe((state, previous) => {
        const was = previous.request?.spaceKey === spaceKey;
        const is = state.request?.spaceKey === spaceKey;
        if (was && !is) gone();
      }),
    [spaceKey],
  );
}
