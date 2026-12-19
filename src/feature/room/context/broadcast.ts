import type { Room } from "livekit-client";
import React from "react";

export interface BroadcastRoom {
  /** The app's one broadcast room, for an admin to publish into. */
  room: Room;
  /** May publish a microphone here: you're an admin. */
  canSpeak: boolean;
}

export const BroadcastContext = React.createContext<BroadcastRoom | undefined>(
  undefined,
);

export function useBroadcastContext(): BroadcastRoom {
  const value = React.useContext(BroadcastContext);
  if (value === undefined) {
    throw new Error("useBroadcastContext must be used inside BroadcastHost");
  }
  return value;
}
