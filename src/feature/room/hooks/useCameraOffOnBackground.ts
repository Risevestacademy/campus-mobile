import { type Room, RoomEvent, Track } from "livekit-client";
import React from "react";
import { AppState } from "react-native";

import { switchOff } from "./switchOff";

/**
 * Turns your camera off the moment the app goes to the background, and leaves
 * it off on return: showing yourself again is for you to choose. Audio carries
 * on. iOS's passing `inactive` (a notification shade, a call banner) doesn't
 * count.
 *
 * A camera still on its way on is left alone until it publishes: Android also
 * reports `background` while its permission dialog is up, and switching off
 * then would undo the tap that opened it. One that publishes with the app
 * still away goes off there and then.
 */
export function useCameraOffOnBackground(room: Room) {
  React.useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      const { localParticipant } = room;
      if (state === "background" && localParticipant.isCameraEnabled) {
        switchOff(localParticipant, "camera");
      }
    });
    const onPublished = (publication: { source: Track.Source }) => {
      if (
        publication.source === Track.Source.Camera &&
        AppState.currentState === "background"
      ) {
        switchOff(room.localParticipant, "camera");
      }
    };
    room.on(RoomEvent.LocalTrackPublished, onPublished);
    return () => {
      subscription.remove();
      room.off(RoomEvent.LocalTrackPublished, onPublished);
    };
  }, [room]);
}
