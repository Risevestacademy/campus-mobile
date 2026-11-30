import {
  ANSWER_WINDOW_MS,
  awaitWorldAnswer,
  isWalkAnswer,
  resetWorldRequests,
  settleWorldRequests,
} from "@shared/lib/worldRequests";
import type { ServerMessage } from "@shared/lib/ws";

const settle = (message: unknown) =>
  settleWorldRequests(message as ServerMessage);
const refuse = () =>
  settle({ type: "error", code: "NOT_ALLOWED", message: "no" });
const said = (message: ServerMessage) => message.type === "said";
const walkTo = isWalkAnswer({ spaceKey: "studio" });

describe("worldRequests", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    resetWorldRequests();
  });

  afterEach(() => jest.useRealTimers());

  it("gives an error to the oldest request, and only to it", () => {
    const walk = jest.fn();
    const say = jest.fn();
    awaitWorldAnswer(walkTo, walk);
    awaitWorldAnswer(said, say);

    refuse();

    expect(walk).toHaveBeenCalledWith("no");
    expect(say).not.toHaveBeenCalled();

    refuse();

    expect(say).toHaveBeenCalledTimes(1);
    expect(walk).toHaveBeenCalledTimes(1);
  });

  it("passes over a request world has answered", () => {
    const walk = jest.fn();
    const say = jest.fn();
    awaitWorldAnswer(walkTo, walk);
    awaitWorldAnswer(said, say);

    settle({ type: "said" });
    refuse();

    expect(walk).toHaveBeenCalledTimes(1);
    expect(say).not.toHaveBeenCalled();
  });

  it("keeps an ignored request's refusal from the next one", () => {
    const walk = jest.fn();
    const say = jest.fn();
    const ignore = awaitWorldAnswer(walkTo, walk);
    awaitWorldAnswer(said, say);

    ignore();
    refuse();

    expect(walk).not.toHaveBeenCalled();
    expect(say).not.toHaveBeenCalled();
  });

  it("lets an unanswered request lapse", () => {
    const say = jest.fn();
    awaitWorldAnswer(said, say);

    jest.advanceTimersByTime(ANSWER_WINDOW_MS + 1);
    refuse();

    expect(say).not.toHaveBeenCalled();
  });

  it("expects nothing from the last socket", () => {
    const say = jest.fn();
    awaitWorldAnswer(said, say);

    settle({ type: "welcome" });
    refuse();

    expect(say).not.toHaveBeenCalled();
  });

  it("leaves UNAUTHORIZED to the socket", () => {
    const say = jest.fn();
    awaitWorldAnswer(said, say);

    settle({ type: "error", code: "UNAUTHORIZED", message: "expired" });

    expect(say).not.toHaveBeenCalled();
  });

  it("tells walks apart by where they go", () => {
    const frame = (over: object) =>
      ({
        type: "walking",
        userId: null,
        toSpaceKey: null,
        ...over,
      }) as ServerMessage;

    expect(walkTo(frame({ toSpaceKey: "studio" }))).toBe(true);
    expect(walkTo(frame({ toSpaceKey: "hall" }))).toBe(false);
    expect(isWalkAnswer({ userId: "bo" })(frame({ userId: "bo" }))).toBe(true);
    expect(walkTo({ type: "pong" })).toBe(false);
  });
});
