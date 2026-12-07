import type {
  EntryRequestOutcome,
  WalkEndReason,
} from "@shared/lib/generated/world-protocol";
import type { ClientMessage, ServerMessage } from "@shared/lib/ws";

import type { EntryRequest } from "./entryRequest";

/** How long a request waits for an answer before it's withdrawn. */
export const ANSWER_TIMEOUT_MS = 2 * 60_000;

export type EntryRequestEvent =
  | { type: "message"; message: ServerMessage; selfId: string | null }
  /** The socket closed: world withdraws an open request with it. */
  | { type: "disconnected" }
  /** Nobody answered within ANSWER_TIMEOUT_MS. */
  | { type: "timedOut"; requestId: string };

export type EntryRequestEffect =
  | { type: "send"; message: ClientMessage }
  | {
      type: "toast";
      kind: "success" | "error";
      message: string;
      title?: string;
    };

export type EntryRequestStep = {
  request: EntryRequest | null;
  effects: EntryRequestEffect[];
};

/** Why a request ended without getting you in, as the app words it. */
const ENDED: Partial<Record<EntryRequestOutcome, string>> = {
  declined: "They said no this time. You can ask again in 30 seconds.",
  walked_away: "You walked away from the door, so the request ended.",
  nobody_inside: "Nobody inside can let you in right now.",
  cancelled: "This space isn't taking requests any more.",
};

const walkToDoorEnded = (reason: WalkEndReason) =>
  reason === "refused"
    ? "Nobody inside can let you in right now."
    : reason === "full"
      ? "This space is full right now."
      : "You didn't get to the door. Try again.";

const walkInEnded = (reason: WalkEndReason) =>
  reason === "full"
    ? "It filled up before you got in."
    : "You were let in, but didn't make it inside. Try again.";

const same = (request: EntryRequest): EntryRequestStep => ({
  request,
  effects: [],
});

const cleared: EntryRequestStep = { request: null, effects: [] };

/** Over without getting in: kept, with the reason, until you dismiss it. */
function end(request: EntryRequest, reason: string): EntryRequestStep {
  return {
    request: { ...request, phase: "ended", reason, requestId: null },
    effects: [
      {
        type: "toast",
        kind: "error",
        message: reason,
        title: `Not let into ${request.spaceName}`,
      },
    ],
  };
}

/**
 * The next state of your request to enter a locked space, and what to do
 * about it, for one event. Pure, so every path can be tested on its own.
 *
 * walking: on the way to the door; world refuses the walk there, and the
 * request goes out. waiting: asked, for somebody inside to answer.
 * entering: let in, walking through. ended: over, with a reason.
 */
export function stepEntryRequest(
  request: EntryRequest | null,
  event: EntryRequestEvent,
): EntryRequestStep {
  // Nothing open, or already over here: nothing more to act on.
  if (!request || request.phase === "ended") {
    return { request, effects: [] };
  }
  const { spaceKey, spaceName } = request;

  if (event.type === "disconnected") {
    if (request.cancelling) return cleared;
    return end(request, "You lost your connection, so the request ended.");
  }

  if (event.type === "timedOut") {
    if (request.phase !== "waiting" || request.requestId !== event.requestId) {
      return same(request);
    }
    const ended = end(request, "Nobody answered, so the request ended.");
    return {
      ...ended,
      effects: [
        {
          type: "send",
          message: {
            type: "withdrawEntryRequest",
            requestId: event.requestId,
          },
        },
        ...ended.effects,
      ],
    };
  }

  const { message, selfId } = event;
  switch (message.type) {
    case "walkEnded": {
      if (message.toSpaceKey !== spaceKey) return same(request);
      if (message.reason === "arrived") {
        return {
          request: null,
          effects:
            request.phase === "entering"
              ? [
                  {
                    type: "toast",
                    kind: "success",
                    message: `You're in ${spaceName}`,
                  },
                ]
              : [],
        };
      }
      // Stopped on purpose.
      if (request.cancelling) return cleared;
      if (request.phase === "entering") {
        return end(request, walkInEnded(message.reason));
      }
      if (request.phase !== "walking") return same(request);

      const blockedBy = message.spaceKey;
      if (message.reason === "refused" && blockedBy && blockedBy !== spaceKey) {
        return end(request, "Another locked space is in the way.");
      }
      if (message.reason === "refused" && message.mayAsk) {
        return {
          request: { ...request, asked: true },
          effects: [
            { type: "send", message: { type: "requestEntry", spaceKey } },
          ],
        };
      }
      return end(request, walkToDoorEnded(message.reason));
    }

    case "entryRequested": {
      if (message.userId !== selfId || message.spaceKey !== spaceKey) {
        return same(request);
      }
      if (request.cancelling) {
        // Cancelled before world named it: withdraw it now.
        return {
          request: { ...request, requestId: message.requestId },
          effects: [
            {
              type: "send",
              message: {
                type: "withdrawEntryRequest",
                requestId: message.requestId,
              },
            },
          ],
        };
      }
      return same({
        ...request,
        phase: "waiting",
        requestId: message.requestId,
      });
    }

    case "entryRequestEnded": {
      if (message.userId !== selfId || message.spaceKey !== spaceKey) {
        return same(request);
      }
      if (message.outcome === "withdrawn" || request.cancelling) return cleared;
      if (message.outcome === "admitted" || message.outcome === "not_needed") {
        // "You're in" waits for the walk in to arrive.
        return {
          request: { ...request, phase: "entering", requestId: null },
          effects: [{ type: "send", message: { type: "goToSpace", spaceKey } }],
        };
      }
      return end(request, ENDED[message.outcome] ?? "Your request ended.");
    }

    case "error": {
      // World refused to take the request, e.g. asked again too soon.
      // Errors don't say what they answer: only one sent and not yet named
      // can be ours.
      const ours =
        message.code === "NOT_ALLOWED" &&
        request.phase === "walking" &&
        request.asked &&
        !request.requestId;
      if (!ours) return same(request);
      if (request.cancelling) return cleared;
      return end(
        request,
        message.message || "You can't ask to join right now.",
      );
    }

    default:
      return same(request);
  }
}
