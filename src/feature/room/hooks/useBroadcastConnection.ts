import { useWs } from "@shared/hooks/useWs";
import type { BroadcastCall } from "@shared/lib/generated/world-protocol";
import type { Room } from "livekit-client";
import React from "react";

import { type JoinOutcome, useRoomJoin } from "./useRoomJoin";
import { joinDeadline } from "./useSpaceCall";

/** Waits between tries after a failed join or a lost room, then stays at the last. */
export const BROADCAST_RETRY_MS = [2_000, 10_000, 30_000] as const;

/**
 * Keeps `room` in the broadcast room. Nobody chose to join it, so nobody is
 * asked to retry: a failed join or a lost room tries again on its own, with
 * backoff. A token past its window (a minute for speakers, ten for
 * listeners) can't get back in, so then it asks world for fresh credentials
 * and waits for them.
 */
export function useBroadcastConnection(room: Room, call: BroadcastCall | null) {
  const { rejoin } = useWs();
  const [attempt, setAttempt] = React.useState(0);
  const [outcome, setOutcome] = React.useState<JoinOutcome | null>(null);
  // A token past its window: nothing to try until world sends the next.
  const [spentToken, setSpentToken] = React.useState<string | null>(null);
  // Failures since the last time it got in, for the backoff.
  const failures = React.useRef(0);

  // A new room, or new admin rights, is a new join. A new token for the one
  // you're in isn't.
  const key = call
    ? `${JSON.stringify([call.url, call.room, call.canSpeak])}#${attempt}`
    : null;
  const settled = outcome && outcome.key === key ? outcome.phase : null;
  const lost = settled === "failed" || settled === "dropped";

  useRoomJoin({
    room,
    label: "broadcast",
    joinKey: call && !lost && call.token !== spentToken ? key : null,
    // Every voice in here plays, over everything else. Joining publishes
    // nothing: an admin turns their microphone on to speak.
    request: () =>
      call
        ? {
            url: call.url,
            token: call.token,
            options: { autoSubscribe: true },
          }
        : null,
    setOutcome,
  });

  React.useEffect(() => {
    if (settled === "connected") failures.current = 0;
  }, [settled]);

  React.useEffect(() => {
    if (!lost || !call) return;
    const delay = BROADCAST_RETRY_MS[failures.current] ?? BROADCAST_RETRY_MS[2];
    const timer = setTimeout(() => {
      failures.current += 1;
      if (Date.now() >= joinDeadline(call.token)) {
        // World answers with a new `broadcast`, which this then joins.
        setSpentToken(call.token);
        rejoin();
      }
      setAttempt((a) => a + 1);
    }, delay);
    return () => clearTimeout(timer);
  }, [lost, call, rejoin]);
}
