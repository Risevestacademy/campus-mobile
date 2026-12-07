import type { EntryRequest } from "@features/campus/store/entryRequest";
import {
  type EntryRequestEvent,
  stepEntryRequest,
} from "@features/campus/store/entryRequestMachine";
import type { ServerMessage } from "@shared/lib/ws";

const request = (overrides: Partial<EntryRequest> = {}): EntryRequest => ({
  spaceKey: "pod-1",
  spaceName: "Study Pod 1",
  phase: "walking",
  requestId: null,
  reason: null,
  cancelling: false,
  asked: false,
  ...overrides,
});

const message = (frame: object): EntryRequestEvent => ({
  type: "message",
  message: frame as ServerMessage,
  selfId: "me",
});

const walkEnded = (reason: string, extra: object = {}) =>
  message({
    type: "walkEnded",
    toSpaceKey: "pod-1",
    reason,
    spaceKey: null,
    mayAsk: false,
    ...extra,
  });

const requestEnded = (outcome: string) =>
  message({
    type: "entryRequestEnded",
    requestId: "r1",
    userId: "me",
    spaceKey: "pod-1",
    outcome,
    answeredBy: null,
  });

const sent = (step: ReturnType<typeof stepEntryRequest>) =>
  step.effects.filter((e) => e.type === "send").map((e) => e.message);

const toasts = (step: ReturnType<typeof stepEntryRequest>) =>
  step.effects.filter((e) => e.type === "toast");

describe("stepEntryRequest", () => {
  describe("walking to the door", () => {
    it("asks once the walk stops at the door it may ask at", () => {
      const step = stepEntryRequest(
        request(),
        walkEnded("refused", { spaceKey: "pod-1", mayAsk: true }),
      );

      expect(sent(step)).toEqual([{ type: "requestEntry", spaceKey: "pod-1" }]);
      expect(step.request?.asked).toBe(true);
    });

    it("doesn't ask a locked space in the way", () => {
      const step = stepEntryRequest(
        request(),
        walkEnded("refused", { spaceKey: "lab", mayAsk: true }),
      );

      expect(sent(step)).toEqual([]);
      expect(step.request?.phase).toBe("ended");
      expect(step.request?.reason).toBe("Another locked space is in the way.");
    });

    it.each([
      ["refused", "Nobody inside can let you in right now."],
      ["full", "This space is full right now."],
      ["no_way", "You didn't get to the door. Try again."],
    ])("ends when the walk ends %s", (reason, text) => {
      const step = stepEntryRequest(request(), walkEnded(reason));

      expect(step.request).toMatchObject({ phase: "ended", reason: text });
      expect(toasts(step)).toHaveLength(1);
    });

    it("clears when you stopped it on purpose", () => {
      const step = stepEntryRequest(
        request({ cancelling: true }),
        walkEnded("stopped"),
      );

      expect(step.request).toBeNull();
    });
  });

  describe("waiting for an answer", () => {
    const waiting = () => request({ phase: "waiting", requestId: "r1" });

    it("waits once world names the request", () => {
      const step = stepEntryRequest(
        request({ asked: true }),
        message({
          type: "entryRequested",
          requestId: "r1",
          userId: "me",
          spaceKey: "pod-1",
        }),
      );

      expect(step.request).toMatchObject({ phase: "waiting", requestId: "r1" });
    });

    it("withdraws one cancelled before world named it", () => {
      const step = stepEntryRequest(
        request({ asked: true, cancelling: true }),
        message({
          type: "entryRequested",
          requestId: "r1",
          userId: "me",
          spaceKey: "pod-1",
        }),
      );

      expect(sent(step)).toEqual([
        { type: "withdrawEntryRequest", requestId: "r1" },
      ]);
    });

    it.each([["admitted"], ["not_needed"]])(
      "walks you in on %s, without saying you're in yet",
      (outcome) => {
        const step = stepEntryRequest(waiting(), requestEnded(outcome));

        expect(step.request?.phase).toBe("entering");
        expect(sent(step)).toEqual([{ type: "goToSpace", spaceKey: "pod-1" }]);
        expect(toasts(step)).toEqual([]);
      },
    );

    it.each([
      ["declined", "They said no this time. You can ask again in 30 seconds."],
      ["walked_away", "You walked away from the door, so the request ended."],
      ["nobody_inside", "Nobody inside can let you in right now."],
      ["cancelled", "This space isn't taking requests any more."],
    ])("ends on %s and says why", (outcome, text) => {
      const step = stepEntryRequest(waiting(), requestEnded(outcome));

      expect(step.request).toMatchObject({ phase: "ended", reason: text });
      expect(toasts(step)[0]).toMatchObject({ kind: "error", message: text });
    });

    it("clears once withdrawn", () => {
      expect(
        stepEntryRequest(waiting(), requestEnded("withdrawn")).request,
      ).toBeNull();
    });

    it("withdraws it and says nobody answered when time runs out", () => {
      const step = stepEntryRequest(waiting(), {
        type: "timedOut",
        requestId: "r1",
      });

      expect(sent(step)).toEqual([
        { type: "withdrawEntryRequest", requestId: "r1" },
      ]);
      expect(step.request).toMatchObject({
        phase: "ended",
        reason: "Nobody answered, so the request ended.",
      });
      expect(toasts(step)).toHaveLength(1);
    });

    it("ignores a timeout for a request that's moved on", () => {
      const step = stepEntryRequest(
        request({ phase: "waiting", requestId: "r2" }),
        { type: "timedOut", requestId: "r1" },
      );

      expect(step.effects).toEqual([]);
      expect(step.request?.phase).toBe("waiting");
    });
  });

  describe("walking in after a yes", () => {
    const entering = () => request({ phase: "entering" });

    it("says you're in once you arrive", () => {
      const step = stepEntryRequest(entering(), walkEnded("arrived"));

      expect(step.request).toBeNull();
      expect(toasts(step)).toEqual([
        { type: "toast", kind: "success", message: "You're in Study Pod 1" },
      ]);
    });

    it.each([
      ["full", "It filled up before you got in."],
      ["refused", "You were let in, but didn't make it inside. Try again."],
      ["no_way", "You were let in, but didn't make it inside. Try again."],
    ])(
      "ends when the walk in ends %s, instead of waiting forever",
      (reason, text) => {
        const step = stepEntryRequest(entering(), walkEnded(reason));

        expect(step.request).toMatchObject({ phase: "ended", reason: text });
      },
    );
  });

  describe("world refusing the request", () => {
    const refused = message({
      type: "error",
      code: "NOT_ALLOWED",
      message: "Asked too soon.",
    });

    it("ends with world's reason once it was sent", () => {
      const step = stepEntryRequest(request({ asked: true }), refused);

      expect(step.request).toMatchObject({
        phase: "ended",
        reason: "Asked too soon.",
      });
    });

    it("clears when you'd already cancelled", () => {
      expect(
        stepEntryRequest(request({ asked: true, cancelling: true }), refused)
          .request,
      ).toBeNull();
    });

    it("ignores an error before the request went out", () => {
      const step = stepEntryRequest(request(), refused);

      expect(step.request?.phase).toBe("walking");
    });
  });

  describe("losing the connection", () => {
    it.each([["walking"], ["waiting"], ["entering"]] as const)(
      "ends a request that was %s",
      (phase) => {
        const step = stepEntryRequest(request({ phase }), {
          type: "disconnected",
        });

        expect(step.request).toMatchObject({
          phase: "ended",
          reason: "You lost your connection, so the request ended.",
        });
      },
    );

    it("clears one you'd cancelled", () => {
      expect(
        stepEntryRequest(request({ cancelling: true }), {
          type: "disconnected",
        }).request,
      ).toBeNull();
    });
  });

  it("does nothing more once a request has ended", () => {
    const ended = request({ phase: "ended", reason: "No." });

    const step = stepEntryRequest(ended, requestEnded("withdrawn"));

    expect(step.request).toBe(ended);
    expect(step.effects).toEqual([]);
  });

  it("ignores messages about other people and spaces", () => {
    const waiting = request({ phase: "waiting", requestId: "r1" });

    const step = stepEntryRequest(waiting, {
      type: "message",
      message: {
        type: "entryRequestEnded",
        requestId: "r9",
        userId: "bo",
        spaceKey: "pod-1",
        outcome: "declined",
        answeredBy: null,
      } as ServerMessage,
      selfId: "me",
    });

    expect(step.request).toBe(waiting);
  });
});
