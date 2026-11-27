import type { Room } from "livekit-client";
import React from "react";
import { AppState } from "react-native";

import { switchOff } from "./switchOff";

/**
 * Turns your camera off the moment the app goes to the background, and leaves
 * it off on return: showing yourself again is for you to choose. Audio carries
 * on. iOS's passing `inactive` (a notification shade, a call banner) doesn't
 * count.
 */
export function useCameraOffOnBackground(room: Room) {
  React.useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "background") switchOff(room.localParticipant, "camera");
    });
    return () => subscription.remove();
  }, [room]);
}
