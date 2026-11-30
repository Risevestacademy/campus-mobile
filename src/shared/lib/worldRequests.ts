import type { ServerMessage } from "./ws";

/**
 * Which request an `error` frame refuses. Frames carry no id, but world
 * answers in order, so every request that can be refused waits here in the
 * order it was sent, and an `error` belongs to the oldest one unanswered.
 */

/** How long an unanswered request can still claim an `error`. */
export const ANSWER_WINDOW_MS = 3_000;

type AnswerTest = (message: ServerMessage) => boolean;
type Refused = (reason: string) => void;

type Request = {
  isAnswer: AnswerTest;
  onRefused?: Refused;
  sentAt: number;
};

let waiting: Request[] = [];

/**
 * Call once a request has gone out. Returns `ignore`, which drops `onRefused`
 * while still letting this request, not a later one, take its own refusal.
 */
export function awaitWorldAnswer(isAnswer: AnswerTest, onRefused?: Refused) {
  const request: Request = { isAnswer, onRefused, sentAt: Date.now() };
  waiting.push(request);
  return () => {
    request.onRefused = undefined;
  };
}

/** Takes every server frame, once each, before anyone else reads it. */
export function settleWorldRequests(message: ServerMessage) {
  // A new socket: nothing sent on the last one will be answered.
  if (message.type === "welcome") {
    waiting = [];
    return;
  }
  const oldest = Date.now() - ANSWER_WINDOW_MS;
  waiting = waiting.filter((request) => request.sentAt >= oldest);
  if (message.type === "error") {
    // UNAUTHORIZED is about the socket, not a request.
    if (message.code !== "UNAUTHORIZED") {
      waiting.shift()?.onRefused?.(message.message);
    }
    return;
  }
  const answered = waiting.findIndex((request) => request.isAnswer(message));
  if (answered !== -1) waiting.splice(answered, 1);
}

export function resetWorldRequests() {
  waiting = [];
}

/** Whether a frame answers a walk to this space, or to this person. */
export function isWalkAnswer(
  target: { spaceKey: string } | { userId: string },
): AnswerTest {
  return (message) => {
    if (message.type !== "walking" && message.type !== "walkEnded") {
      return false;
    }
    return "spaceKey" in target
      ? message.toSpaceKey === target.spaceKey
      : message.userId === target.userId;
  };
}
