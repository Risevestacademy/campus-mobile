import { RoomContext } from "@livekit/react-native";
import { Room } from "livekit-client";
import React from "react";

import { SpaceRoomContext } from "../context/spaceRoom";
import {
  useAudioSession,
  useBroadcastDucking,
  useCameraOffOnBackground,
  useKeepCallInBackground,
  useProximitySubscriptions,
  useSpaceRoom,
} from "../hooks";

/**
 * While in the call: hear only the nearby in a proximity space, go quieter
 * under a broadcast, and hold the audio session open. Renders nothing.
 */
function SpaceAudio() {
  useAudioSession();
  useProximitySubscriptions();
  useBroadcastDucking();
  return null;
}

/** Connected: a call with others in it carries on in the background. */
function CallInBackground() {
  useKeepCallInBackground();
  return null;
}

/**
 * Keeps you in the call for the space you're standing in, wherever you are
 * in the app, so you hear people as soon as they're in earshot. One `Room`
 * for the app's life, given to LiveKit's hooks through `RoomContext`: the
 * space screen, the floating call and the rest read the same call. Mount it
 * inside `SpaceCallProvider`, around the screens.
 */
export function SpaceRoomHost({ children }: { children: React.ReactNode }) {
  const [room] = React.useState(() => new Room());
  const spaceRoom = useSpaceRoom(room);
  useCameraOffOnBackground(room);
  const inCall =
    spaceRoom.phase === "connecting" || spaceRoom.phase === "connected";

  return (
    <SpaceRoomContext.Provider value={spaceRoom}>
      <RoomContext.Provider value={room}>
        {inCall ? <SpaceAudio /> : null}
        {spaceRoom.phase === "connected" ? <CallInBackground /> : null}
        {children}
      </RoomContext.Provider>
    </SpaceRoomContext.Provider>
  );
}
