import { toast } from "@shared/components/atoms";
import type { ClientMessage } from "@shared/lib/ws";

import { useWs } from "./useWs";

/**
 * Asks world to walk you somewhere. Says so when campus isn't connected, and
 * returns whether the request was sent; success toasts are the caller's.
 */
export function useWalk() {
  const { send } = useWs();

  return (message: ClientMessage) => {
    const sent = send(message);
    if (!sent) {
      toast.error(
        "You're not connected to campus right now.",
        "Can't walk there",
      );
    }
    return sent;
  };
}
