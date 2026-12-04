import { Room } from "livekit-client";
import React from "react";

import { BroadcastContext } from "../context/broadcast";
import {
  useAudioSession,
  useBroadcastCall,
  useBroadcastConnection,
} from "../hooks";

/** While there's a broadcast room: holds the audio session. Renders nothing. */
function BroadcastAudio() {
  useAudioSession();
  return null;
}

/**
 * The cohort's broadcast room, where admins speak to the whole campus. One
 * `Room` for the app's life: you stay in it wherever you walk, alongside the
 * call for your space. It isn't LiveKit's `RoomContext` room (that's the
 * space call), so read it with `useBroadcast`. Mount it around
 * `SpaceRoomHost`, which goes quieter under a broadcast.
 */
export function BroadcastHost({ children }: { children: React.ReactNode }) {
  const [room] = React.useState(() => new Room());
  const call = useBroadcastCall();
  useBroadcastConnection(room, call);
  const canSpeak = call?.canSpeak ?? false;
  const value = React.useMemo(() => ({ room, canSpeak }), [room, canSpeak]);

  return (
    <BroadcastContext.Provider value={value}>
      {call ? <BroadcastAudio /> : null}
      {children}
    </BroadcastContext.Provider>
  );
}
