import { toast } from "@shared/components/atoms";
import { useWorldAnswer } from "@shared/hooks/useWorldAnswer";
import { useWs } from "@shared/hooks/useWs";
import type { Status } from "@shared/lib/generated/world-protocol";
import { useMyStatus, useMyStatusUntil, useWorldStore } from "@store/world";

/**
 * Your status as world last reported it, when it ends if you chose it for a
 * while, and a way to change it. A change shows once world echoes it back
 * as `statusChanged`, not before; if world refuses it instead, it says so.
 */
export function useAvailability() {
  const { send } = useWs();
  const status = useMyStatus();
  const until = useMyStatusUntil();
  const awaitAnswer = useWorldAnswer();

  /** `forSeconds` sets it for that long only; leave it out for one that lasts. */
  const setStatus = (next: Status, forSeconds?: number) => {
    const sent = send({
      type: "setStatus",
      status: next,
      ...(forSeconds ? { forSeconds } : {}),
    });
    if (!sent) {
      toast.error("You're not connected to campus. Try again in a moment.");
      return;
    }
    awaitAnswer(
      (message) =>
        message.type === "statusChanged" &&
        message.userId === useWorldStore.getState().selfId,
      (reason) => {
        console.warn("World refused setStatus:", reason);
        toast.error(
          "Campus didn't accept that change. Try again in a moment.",
          "Status not changed",
        );
      },
    );
  };

  return { status, until, setStatus };
}
