import React from "react";

import type { SpaceCall } from "../hooks/useSpaceCall";

export const SpaceCallContext = React.createContext<SpaceCall | undefined>(
  undefined,
);

export function useSpaceCallContext(): SpaceCall {
  const value = React.useContext(SpaceCallContext);
  if (value === undefined) {
    throw new Error(
      "useSpaceCallContext must be used inside SpaceCallProvider",
    );
  }
  return value;
}
