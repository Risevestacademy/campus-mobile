import type { LocalParticipant } from "livekit-client";

/**
 * Turns your camera or microphone off. LiveKit does nothing when it's off
 * already, and waits for one still being turned on before switching it off.
 */
export function switchOff(
  participant: LocalParticipant,
  source: "camera" | "microphone",
) {
  const done =
    source === "camera"
      ? participant.setCameraEnabled(false)
      : participant.setMicrophoneEnabled(false);
  void done.catch((error: unknown) => {
    console.warn(`[${source}] couldn't switch off:`, error);
  });
}
