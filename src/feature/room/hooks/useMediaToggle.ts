import { useLocalParticipant } from "@livekit/react-native";
import React from "react";

import { useCanPublish } from "./useCanPublish";

/**
 * Your microphone or camera in the space call. `permissionDenied` turns true
 * when switching it fails, which is how a denied permission surfaces.
 */
export function useMediaToggle(source: "microphone" | "camera") {
  const { localParticipant, isMicrophoneEnabled, isCameraEnabled } =
    useLocalParticipant();
  const canPublish = useCanPublish();
  const [permissionDenied, setPermissionDenied] = React.useState(false);
  const enabled = source === "camera" ? isCameraEnabled : isMicrophoneEnabled;

  const toggle = React.useCallback(async () => {
    try {
      if (source === "camera") {
        await localParticipant.setCameraEnabled(!enabled);
      } else {
        await localParticipant.setMicrophoneEnabled(!enabled);
      }
    } catch (error) {
      if (__DEV__) console.warn(`[${source}]`, error);
      setPermissionDenied(true);
    }
  }, [source, localParticipant, enabled]);

  const dismissPermissionDenied = React.useCallback(
    () => setPermissionDenied(false),
    [],
  );

  return {
    canPublish,
    enabled,
    toggle,
    permissionDenied,
    dismissPermissionDenied,
  };
}
