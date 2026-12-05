import { useActiveCohort } from "@shared/hooks/useActiveCohort";
import { useWs } from "@shared/hooks/useWs";
import type { BroadcastCall } from "@shared/lib/generated/world-protocol";
import React from "react";

import { isSocketLive, resumesCalls } from "./callLifetime";

const NONE = { call: null, cohortId: null };

/**
 * The cohort's broadcast room credentials, from world's `broadcast` frame:
 * sent on arrival and again when you're made or stop being an admin. Null
 * where there's no room to join. A new socket for the same avatar keeps it
 * until it sends the next. Becoming a watcher (`watching`, `replaced`) or the
 * socket going away for good drops it: only the device standing for you is in
 * the broadcast room.
 */
export function useBroadcastCall(): BroadcastCall | null {
  const [state, setState] = React.useState<{
    call: BroadcastCall | null;
    cohortId: string | null;
  }>(NONE);
  const selfId = React.useRef<string | null>(null);
  const { subscribe, status } = useWs();
  const { cohortId } = useActiveCohort();
  const shown = React.useRef(cohortId);
  React.useEffect(() => {
    shown.current = cohortId;
  }, [cohortId]);

  React.useEffect(
    () =>
      subscribe((message) => {
        switch (message.type) {
          case "welcome": {
            const resumes = resumesCalls(message, selfId.current);
            selfId.current = message.userId;
            if (!resumes) setState(NONE);
            else setState((s) => (s.cohortId === shown.current ? s : NONE));
            return;
          }
          case "watching":
          case "replaced":
            // A watcher is sent none.
            setState(NONE);
            return;
          case "broadcast":
            setState({ call: message.call, cohortId: shown.current });
            return;
        }
      }),
    [subscribe],
  );

  const live = isSocketLive(status);
  if (!live && state.call) setState(NONE);
  return live && state.cohortId === cohortId ? state.call : null;
}
