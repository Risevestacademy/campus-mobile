import { createContext } from "react";

import type {
  ClientMessage,
  CloseReason,
  ServerMessage,
} from "./generated/world-protocol";

export type { ClientMessage, ServerMessage };

export type ServerMessageListener = (message: ServerMessage) => void;

/**
 * idle: signed out or no cohort, so nothing to connect to.
 * connecting: dialing, or waiting to retry (including while backgrounded).
 * open: `socket` is usable.
 * replaced: this account opened the cohort elsewhere and we couldn't stay on
 *   as a watcher; call `reconnect` only when the person asks to come back.
 * refused: world turned the socket away for good; see `closeReason`.
 */
/**
 * away: closed on purpose while the app is in the background, with nothing
 * holding it open there. Calls end with it; coming back reconnects.
 */
export type WebSocketStatus =
  "idle" | "connecting" | "open" | "away" | "replaced" | "refused";

export type WebSocketState = {
  socket: WebSocket | null;
  status: WebSocketStatus;
  /** World's close reason when status is `replaced` or `refused`. */
  closeReason: string | null;
  /**
   * Start over: after `replaced` or `refused`, or to enter here from
   * watching. take (the default) claims the avatar, so only when the person
   * asks; ifFree claims it only when nobody holds it.
   */
  reconnect: (enter?: EnterMode) => void;
  /**
   * Reopens the socket while standing for you, resuming the avatar world
   * holds for it. World takes it as an arrival, so it sends fresh `call` and
   * `broadcast` credentials. Does nothing unless admitted and open.
   */
  rejoin: () => void;
  /** Sends when open; returns false (and drops it) otherwise. */
  send: (message: ClientMessage) => boolean;
  /**
   * Every server frame, from the first one on each socket. Works before the
   * socket opens, so `welcome` and `snapshot` aren't missed. Returns unsubscribe.
   */
  subscribe: (listener: ServerMessageListener) => () => void;
};

// `undefined` means "no provider above".
export const WebSocketContext = createContext<WebSocketState | undefined>(
  undefined,
);

export type CloseAction =
  "reconnect" | "refresh" | "signOut" | "stop" | "replaced";

// What docs/world-protocol.md says to do for each reason world closes with.
// A Record, so a reason added to the schema fails typecheck until handled.
const CLOSE_REASON_ACTIONS: Record<CloseReason, CloseAction> = {
  no_token: "signOut",
  token_not_usable: "refresh",
  session_expired: "refresh",
  session_ended: "refresh",
  session_revoked: "signOut",
  wrong_scope: "stop",
  account_suspended: "signOut",
  account_gone: "signOut",
  origin_not_allowed: "stop",
  no_cohort: "stop",
  not_a_member: "stop",
  rate_limited: "reconnect",
  entered_elsewhere: "replaced",
  "server shutting down": "reconnect",
  internal_error: "reconnect",
};

const ENTERED_ELSEWHERE = 4000;
const POLICY_VIOLATION = 1008;

export function closeAction(code: number, reason: string): CloseAction {
  if (code === ENTERED_ELSEWHERE) return "replaced";
  // 1001, 1011, and the client-side 1006/1009: transient.
  if (code !== POLICY_VIOLATION) return "reconnect";
  // Never retry a refusal we don't understand.
  return Object.prototype.hasOwnProperty.call(CLOSE_REASON_ACTIONS, reason)
    ? CLOSE_REASON_ACTIONS[reason as CloseReason]
    : "stop";
}

/** world admits a socket to the cohort named on the upgrade. */
/**
 * How a socket enters the campus when the account is already in it elsewhere.
 * take: this one becomes the avatar and the other is `replaced`. ifFree: the
 * avatar only if nobody holds it, a watcher otherwise, and later `watching`
 * rather than `replaced` when another takes it.
 */
export type EnterMode = "take" | "ifFree";

export function worldSocketUrl(
  url: string,
  {
    cohortId,
    enter,
    resume,
  }: {
    cohortId: string;
    enter: EnterMode;
    /**
     * The `connectionId` of the socket that just dropped. While world holds
     * the avatar for it after a drop, an ifFree socket naming it gets the
     * avatar back instead of watching it.
     */
    resume?: string | null;
  },
): string {
  const separator = url.includes("?") ? "&" : "?";
  const resumeParam = resume ? `&resume=${encodeURIComponent(resume)}` : "";
  return `${url}${separator}cohortId=${encodeURIComponent(cohortId)}&enter=${enter}${resumeParam}`;
}

// React Native's WebSocket accepts a third `options` argument for headers,
// but the DOM typings it inherits only declare (url, protocols).
type NativeWebSocketConstructor = new (
  url: string,
  protocols?: string | string[] | null,
  options?: { headers?: Record<string, string> },
) => WebSocket;

export function createWebSocket(
  url: string,
  headers: Record<string, string>,
): WebSocket {
  const NativeWebSocket = WebSocket as unknown as NativeWebSocketConstructor;
  return new NativeWebSocket(url, null, { headers });
}

/** Any JSON object with a string `type`; the shape is world's to guarantee. */
export function parseServerMessage(data: unknown): ServerMessage | null {
  if (typeof data !== "string") return null;
  try {
    const frame: unknown = JSON.parse(data);
    if (typeof frame !== "object" || frame === null) return null;
    if (typeof (frame as { type?: unknown }).type !== "string") return null;
    return frame as ServerMessage;
  } catch {
    return null;
  }
}
