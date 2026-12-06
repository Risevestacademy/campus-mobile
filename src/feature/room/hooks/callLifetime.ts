import type { WelcomeMessage } from "@shared/lib/generated/world-protocol";
import type { WebSocketState } from "@shared/lib/ws";

/**
 * The socket is up or coming back. Otherwise it's gone, for good (signed
 * out, refused, replaced) or until the app returns (away in the background
 * with nothing holding it), and the calls it gave you go with it.
 */
export function isSocketLive(status: WebSocketState["status"]) {
  return status === "open" || status === "connecting";
}

/**
 * Whether a `welcome` carries on from the last one: the same person, still
 * standing for themselves, on a new socket after a drop or a rejoin for fresh
 * credentials. The calls from the last socket then stand until this one sends
 * its own, so refreshing one never cuts off the other.
 */
export function resumesCalls(
  welcome: WelcomeMessage,
  lastUserId: string | null,
) {
  return welcome.mode === "avatar" && welcome.userId === lastUserId;
}
