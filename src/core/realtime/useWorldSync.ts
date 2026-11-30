import { DESKS_QUERY_KEY } from "@shared/hooks/useDesks";
import { useWs } from "@shared/hooks/useWs";
import { useChatStore } from "@store/chat";
import { useWorldStore, type WorldState } from "@store/world";
import { useQueryClient } from "@tanstack/react-query";
import React from "react";

function mySpaceKey({ selfId, players }: WorldState) {
  return selfId ? players[selfId]?.spaceKey : undefined;
}

/** Feeds every world message into the world and chat stores while mounted. */
export function useWorldSync() {
  const { subscribe, status } = useWs();
  const queryClient = useQueryClient();

  React.useEffect(
    () =>
      subscribe((message) => {
        // Read before applying: your own `spaceChanged` is told apart by id,
        // and a `snapshot` by the space you were in until it.
        const before = useWorldStore.getState();
        const { selfId } = before;
        before.apply(message);

        const chat = useChatStore.getState();
        if (message.type === "said") {
          chat.say(message, selfId);
        } else if (message.type === "spaceChanged") {
          // Chat is per space and world keeps none: a new space starts empty.
          if (message.userId === selfId) chat.clear();
        } else if (message.type === "snapshot") {
          // A new socket, say for fresh call credentials. The chat stands if
          // it finds you in the space you were in.
          const was = mySpaceKey(before);
          if (!was || was !== mySpaceKey(useWorldStore.getState())) {
            chat.clear();
          }
        }

        // Desks live in campus-api; world only says when they changed.
        if (message.type === "desksChanged") {
          void queryClient.invalidateQueries({ queryKey: DESKS_QUERY_KEY });
        }
      }),
    [subscribe, queryClient],
  );

  React.useEffect(() => {
    const world = useWorldStore.getState();
    // idle: signed out or no cohort, so nothing on screen should survive.
    if (status === "idle") {
      world.reset();
      useChatStore.getState().reset();
    } else if (status !== "open") world.markStale();
  }, [status]);
}
