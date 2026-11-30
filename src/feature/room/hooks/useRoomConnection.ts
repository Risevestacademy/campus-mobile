import { toast } from "@shared/components/atoms";
import { useWorldAnswer } from "@shared/hooks/useWorldAnswer";
import { useWs } from "@shared/hooks/useWs";
import type { WalkEndReason } from "@shared/lib/generated/world-protocol";
import { isWalkAnswer } from "@shared/lib/worldRequests";
import { useIsWatching, useWorldStore } from "@store/world";
import { useRouter } from "expo-router";
import React from "react";

import { useSpaceCallContext } from "../context/spaceCall";
import { useSpaceRoomContext } from "../context/spaceRoom";

/**
 * watching: another device stands for you, so this one stays out.
 * walking: on the way to the space; the room waits for you to arrive.
 * stuck: not in the space, and no walk there under way.
 * waiting: there, but world hasn't sent this space's call yet.
 * refreshing / joining / connected / failed / dropped: the app-wide call's
 * own phase (see `useSpaceRoom`).
 */
export type RoomPhase =
  | "watching"
  | "walking"
  | "stuck"
  | "waiting"
  | "refreshing"
  | "joining"
  | "connected"
  | "failed"
  | "dropped";

/**
 * What the space screen shows for `spaceKey`. The call itself runs app-wide
 * in `SpaceRoomHost`; this walks you there, and once you're in the space asks
 * the host to join even if nobody is in earshot yet, so opening a space
 * never puts you in the conversation you were in before.
 */
export function useRoomConnection(spaceKey: string) {
  const { inSync } = useSpaceCallContext();
  const host = useSpaceRoomContext();
  const { send, subscribe } = useWs();
  const router = useRouter();
  const watching = useIsWatching();
  const here = useWorldStore((state) =>
    state.selfId ? state.players[state.selfId]?.spaceKey === spaceKey : false,
  );
  const [stuck, setStuck] = React.useState<WalkEndReason | null>(null);
  // A walk here is under way. It starts true when the screen is about to ask
  // for one, so that opening it doesn't flash "stuck".
  const [walking, setWalking] = React.useState(() => !here && !watching);
  const awaitAnswer = useWorldAnswer();
  // Arriving ends the walk and whatever stopped an earlier one; a watcher
  // walks nowhere.
  if (here && (walking || stuck)) {
    setWalking(false);
    setStuck(null);
  } else if (watching && walking) {
    setWalking(false);
  }

  const walk = React.useCallback(() => {
    setStuck(null);
    const sent = send({ type: "goToSpace", spaceKey });
    setWalking(sent);
    if (!sent) return;
    awaitAnswer(isWalkAnswer({ spaceKey }), (reason) => {
      // World refused the walk itself, e.g. no such space on this map.
      setWalking(false);
      console.warn("World refused goToSpace:", reason);
      toast.error("That space isn't available right now.", "Can't get there");
      router.back();
    });
  }, [send, spaceKey, awaitAnswer, router]);

  // "Join class" and the like only open the screen: walk there from here.
  const startedHere = React.useRef(here);
  React.useEffect(() => {
    if (!startedHere.current && !watching) walk();
    // Once per space: later changes are you walking, not the screen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spaceKey]);

  // Taking over from the other device, with this screen open: walk there now.
  const wasWatching = React.useRef(watching);
  React.useEffect(() => {
    const tookOver = wasWatching.current && !watching;
    wasWatching.current = watching;
    if (tookOver && !here) walk();
    // Only the takeover starts it, not later steps or a new socket.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watching]);

  React.useEffect(
    () =>
      subscribe((message) => {
        // No `walkEnded` comes for a walk cut off by its socket closing.
        if (message.type === "welcome") {
          setWalking(false);
          return;
        }
        if (message.type === "walking" && message.toSpaceKey === spaceKey) {
          setWalking(true);
          setStuck(null);
          return;
        }
        if (message.type !== "walkEnded" || message.toSpaceKey !== spaceKey) {
          return;
        }
        setWalking(false);
        setStuck(message.reason === "arrived" ? null : message.reason);
      }),
    [subscribe, spaceKey],
  );

  // The screen is open on the space you're in: be in its call.
  const { open } = host;
  React.useEffect(() => {
    if (here && !watching) return open();
  }, [here, watching, open]);

  const phase: RoomPhase = watching
    ? "watching"
    : !here
      ? walking
        ? "walking"
        : "stuck"
      : !inSync || host.phase === "idle"
        ? "waiting"
        : host.phase === "connecting"
          ? "joining"
          : host.phase;

  return { phase, stuckReason: stuck, retry: host.retry, walk };
}
