import { type Room, type RoomConnectOptions, RoomEvent } from "livekit-client";
import React from "react";

import { explainJoinFailure } from "./explainJoinFailure";

export type JoinOutcome = {
  key: string;
  /**
   * failed: the join failed. dropped: the room was lost after joining and
   * LiveKit gave up reconnecting.
   */
  phase: "connected" | "failed" | "dropped";
};

export type JoinRequest = {
  url: string;
  token: string;
  options: RoomConnectOptions;
};

/**
 * Joins `room` once for each `joinKey` and leaves when the key changes or goes
 * null: nothing else can start a join, so a re-render can never restart one
 * mid-way. `request` is read at the moment of joining; null skips the join.
 *
 * A join waits for the last leave to finish. LiveKit emits `Disconnected` only
 * once `disconnect()` is through, so listening any earlier would take the last
 * room's leaving for this join failing.
 *
 * The caller holds the outcome, since what to join next depends on it.
 */
export function useRoomJoin({
  room,
  label,
  joinKey,
  request,
  setOutcome,
}: {
  room: Room;
  label: string;
  joinKey: string | null;
  request: () => JoinRequest | null;
  setOutcome: React.Dispatch<React.SetStateAction<JoinOutcome | null>>;
}) {
  const left = React.useRef<Promise<unknown>>(Promise.resolve());
  const readRequest = React.useEffectEvent(request);

  React.useEffect(() => {
    if (joinKey === null) return;
    let current = true;

    const onDisconnected = () => {
      if (!current) return;
      // Before connecting it's a failed join; after, a lost room.
      setOutcome((prev) =>
        prev?.key === joinKey && prev.phase === "connected"
          ? { key: joinKey, phase: "dropped" }
          : { key: joinKey, phase: "failed" },
      );
    };

    const join = async () => {
      await left.current;
      const next = current ? readRequest() : null;
      if (!next) return;
      room.on(RoomEvent.Disconnected, onDisconnected);
      try {
        await room.connect(next.url, next.token, next.options);
        if (current) setOutcome({ key: joinKey, phase: "connected" });
      } catch (error) {
        if (!current) return;
        console.warn(
          `[${label}] couldn't join:`,
          error instanceof Error ? error.message : error,
        );
        void explainJoinFailure(label, next.url, next.token);
        setOutcome({ key: joinKey, phase: "failed" });
      }
    };
    void join();

    return () => {
      // Ours: leaving, a new token or try, or nothing left to join.
      current = false;
      room.off(RoomEvent.Disconnected, onDisconnected);
      // No longer in. A failure or a drop stays, for the caller to show.
      setOutcome((prev) =>
        prev?.key === joinKey && prev.phase === "connected" ? null : prev,
      );
      left.current = room.disconnect().catch((error: unknown) => {
        console.warn(`[${label}] couldn't leave:`, error);
      });
    };
  }, [joinKey, room, label, setOutcome]);
}
