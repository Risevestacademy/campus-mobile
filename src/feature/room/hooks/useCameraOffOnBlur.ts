import { useLocalParticipant } from "@livekit/react-native";
import { useFocusEffect } from "expo-router";
import React from "react";

import { switchOff } from "./switchOff";

/**
 * Turns your camera off when the space screen stops being the one you're
 * looking at (back gesture, another screen over it): nothing else shows it's
 * on. Your microphone stays as it was, and the floating call can mute it.
 */
export function useCameraOffOnBlur() {
  const { localParticipant } = useLocalParticipant();

  useFocusEffect(
    React.useCallback(
      () => () => switchOff(localParticipant, "camera"),
      [localParticipant],
    ),
  );
}
