import React from "react";

import { SpaceCallContext } from "../context/spaceCall";
import { useSpaceCall } from "../hooks/useSpaceCall";

/**
 * Holds the latest `call` and `nearby` from the world socket. Mounted at the
 * root because the server sends `call` on arrival, before the space screen
 * exists. Only credentials live here; the LiveKit connection is
 * `SpaceRoomHost`'s.
 */
export function SpaceCallProvider({ children }: { children: React.ReactNode }) {
  const value = useSpaceCall();
  return (
    <SpaceCallContext.Provider value={value}>
      {children}
    </SpaceCallContext.Provider>
  );
}
