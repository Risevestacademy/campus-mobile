import {
  useConnectionState,
  useLocalParticipant,
  useRemoteParticipants,
} from "@livekit/react-native";
import { ConnectionState } from "livekit-client";

import { useBroadcastContext } from "../context/broadcast";
import { userIdFromIdentity } from "./useRoomParticipants";

/**
 * What the broadcast room is doing, read from the room itself. A broadcast is
 * live while somebody's microphone is published and on there; it starts and
 * stops as they publish and unpublish.
 */
export function useBroadcast() {
  const { room, canSpeak } = useBroadcastContext();
  const connected = useConnectionState(room) === ConnectionState.Connected;
  const remotes = useRemoteParticipants({ room });
  const { isMicrophoneEnabled } = useLocalParticipant({ room });

  return {
    room,
    connected,
    canSpeak,
    /** User ids of everybody else broadcasting now. */
    speakers: remotes
      .filter((participant) => participant.isMicrophoneEnabled)
      .map((participant) => userIdFromIdentity(participant.identity)),
    /** Your own microphone is live in the broadcast room. */
    speaking: isMicrophoneEnabled,
  };
}
