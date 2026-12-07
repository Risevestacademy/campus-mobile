import { toast } from "@shared/components/atoms";
import { useWs } from "@shared/hooks/useWs";
import { useWorldStore } from "@store/world";
import React from "react";

import { useEntryRequestStore } from "../store/entryRequest";
import {
  ANSWER_TIMEOUT_MS,
  type EntryRequestEvent,
  stepEntryRequest,
} from "../store/entryRequestMachine";

/**
 * Follows your request to enter a locked space for as long as it's open,
 * whatever screen you're on: mount it once, app-wide. The decisions are
 * stepEntryRequest's; this feeds it world's messages, a dropped socket and
 * the answer timeout, and carries out what it says.
 */
export function useEntryRequestWatcher() {
  const { send, subscribe, status } = useWs();
  const waitingFor = useEntryRequestStore((state) =>
    state.request?.phase === "waiting" ? state.request.requestId : null,
  );

  const dispatch = React.useEffectEvent((event: EntryRequestEvent) => {
    const { request, replace } = useEntryRequestStore.getState();
    const next = stepEntryRequest(request, event);
    if (next.request !== request) replace(next.request);
    for (const effect of next.effects) {
      if (effect.type === "send") {
        send(effect.message);
      } else if (effect.kind === "success") {
        toast.success(effect.message);
      } else {
        toast.error(effect.message, effect.title);
      }
    }
  });

  React.useEffect(
    () =>
      subscribe((message) =>
        dispatch({
          type: "message",
          message,
          selfId: useWorldStore.getState().selfId,
        }),
      ),
    [subscribe],
  );

  // World withdraws an open request when the socket closes.
  React.useEffect(() => {
    if (status !== "open") dispatch({ type: "disconnected" });
  }, [status]);

  // Nobody answering doesn't keep you waiting forever.
  React.useEffect(() => {
    if (!waitingFor) return;
    const timer = setTimeout(
      () => dispatch({ type: "timedOut", requestId: waitingFor }),
      ANSWER_TIMEOUT_MS,
    );
    return () => clearTimeout(timer);
  }, [waitingFor]);
}
