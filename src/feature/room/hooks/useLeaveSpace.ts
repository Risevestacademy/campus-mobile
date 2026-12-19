import { useLocalParticipant } from "@livekit/react-native";
import { useRouter } from "expo-router";
import React from "react";

import { switchOff } from "./switchOff";

/**
 * Leaving the space screen on purpose. The call runs app-wide and may carry
 * on, so your microphone and camera go off first: nobody should still hear or
 * see you after you've left.
 */
export function useLeaveSpace() {
  const { localParticipant } = useLocalParticipant();
  const router = useRouter();

  return React.useCallback(() => {
    switchOff(localParticipant, "microphone");
    switchOff(localParticipant, "camera");
    router.back();
  }, [localParticipant, router]);
}
