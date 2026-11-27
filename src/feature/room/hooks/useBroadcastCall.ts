import { useWs } from "@shared/hooks/useWs";
import type { BroadcastCall } from "@shared/lib/generated/world-protocol";
import React from "react";

import { isSocketLive, resumesCalls } from "./callLifetime";

/**
 * The cohort's broadcast room credentials, from world's `broadcast` frame:
 * sent on arrival and again when you're made or stop being an admin. Null
 * where there's no room to join. A new socket for the same avatar keeps it
 * until it sends the next. Becoming a watcher (`watching`, `replaced`) or the
 * socket going away for good drops it: only the device standing for you is in
 * the broadcast room.
 */
export function useBroadcastCall(): BroadcastCall | null {
  const [call, setCall] = React.useState<BroadcastCall | null>(null);
  const selfId = React.useRef<string | null>(null);
  const { subscribe, status } = useWs();

  React.useEffect(
    () =>
      subscribe((message) => {
        switch (message.type) {
          case "welcome": {
            const resumes = resumesCalls(message, selfId.current);
            selfId.current = message.userId;
            if (!resumes) setCall(null);
            return;
          }
          case "watching":
          case "replaced":
            // A watcher is sent none.
            setCall(null);
            return;
          case "broadcast":
            setCall(message.call);
            return;
        }
      }),
    [subscribe],
  );

  const live = isSocketLive(status);
  if (!live && call) setCall(null);
  return live ? call : null;
}
