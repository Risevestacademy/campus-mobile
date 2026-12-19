import React from "react";

import type { useSpaceRoom } from "../hooks/useSpaceRoom";

type SpaceRoom = ReturnType<typeof useSpaceRoom>;

export const SpaceRoomContext = React.createContext<SpaceRoom | undefined>(
  undefined,
);

/** The app-wide space call: its phase, `retry`, and `open` for space screens. */
export function useSpaceRoomContext(): SpaceRoom {
  const value = React.useContext(SpaceRoomContext);
  if (value === undefined) {
    throw new Error("useSpaceRoomContext must be used inside SpaceRoomHost");
  }
  return value;
}
