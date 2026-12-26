import {
  useLocalParticipant,
  useRemoteParticipants,
} from "@livekit/react-native";
import { useBackgroundHold } from "@shared/hooks/useBackgroundHold";
import { useMySpace } from "@store/world";

/**
 * Keeps a call with other people in it going when you leave the app: the
 * app, its microphone and the world socket stay alive in the background, and
 * Android shows an ongoing "In a call" notification. Alone in the room,
 * there's nothing to keep up, so the app is let go as usual. Use it only
 * while connected to the space call.
 */
export function useKeepCallInBackground() {
  const others = useRemoteParticipants().length;
  const { isMicrophoneEnabled } = useLocalParticipant();
  const space = useMySpace();

  useBackgroundHold(
    others > 0
      ? {
          title: "In a call",
          text: space?.name ?? "On campus",
          microphone: isMicrophoneEnabled,
        }
      : null,
  );
}
