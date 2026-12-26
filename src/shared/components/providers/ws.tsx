import {
  type ClientMessage,
  closeAction,
  createWebSocket,
  type EnterMode,
  parseServerMessage,
  type ServerMessageListener,
  WebSocketContext,
  type WebSocketState,
  worldSocketUrl,
} from "@shared/lib/ws";
import {
  isHeldInBackground,
  useBackgroundHoldStore,
} from "@store/backgroundHold";
import { useSessionStore } from "@store/session";
import React from "react";
import { AppState } from "react-native";

export const INITIAL_RETRY_DELAY_MS = 1_000;
export const MAX_RETRY_DELAY_MS = 30_000;

// Client-side code for a connection lost without a close frame.
const ABNORMAL_CLOSURE = 1006;

type ConnectionState = Omit<
  WebSocketState,
  "reconnect" | "rejoin" | "send" | "subscribe"
>;

const IDLE: ConnectionState = {
  socket: null,
  status: "idle",
  closeReason: null,
};
const CONNECTING: ConnectionState = {
  socket: null,
  status: "connecting",
  closeReason: null,
};
const AWAY: ConnectionState = {
  socket: null,
  status: "away",
  closeReason: null,
};

/** How long a socket held through the background has to answer on return. */
export const RETURN_PROBE_MS = 5_000;

function retryDelay(attempt: number): number {
  const delay = Math.min(
    INITIAL_RETRY_DELAY_MS * 2 ** attempt,
    MAX_RETRY_DELAY_MS,
  );
  // Jitter so clients don't all reconnect at once after a server restart.
  return delay / 2 + Math.random() * (delay / 2);
}

export function WebSocketProvider({
  url,
  cohortId,
  origin,
  getAccessToken,
  refreshSession,
  children,
}: {
  url: string;
  /** world admits a socket to one cohort; nothing connects without one. */
  cohortId: string | null;
  /**
   * Sent as `Origin`. RN otherwise derives one from `url`, which world refuses
   * with `origin_not_allowed`.
   */
  origin?: string;
  /** The current access token, sent as a bearer token on the upgrade. */
  getAccessToken: () => Promise<string | null>;
  /** Refreshes the session; resolves true when it succeeded. */
  refreshSession: () => Promise<boolean>;
  children: React.ReactNode;
}) {
  const status = useSessionStore((s) => s.status);
  const [connection, setConnection] =
    React.useState<ConnectionState>(CONNECTING);
  // Bumped by `reconnect` to restart the effect after replaced/refused.
  const [generation, setGeneration] = React.useState(0);
  // How the next fresh start enters; `reconnect` sets it, the effect reads it.
  const restartAs = React.useRef<EnterMode>("take");
  // Set by the running effect: reopens its socket in place. A no-op between
  // effects, when there's nothing to reopen.
  const rejoinCurrent = React.useRef<() => void>(() => {});
  const onRefresh = React.useEffectEvent(() => refreshSession());
  // Outlives sockets, so subscribers attached before a socket opens get its
  // first frames too.
  const listeners = React.useRef(new Set<ServerMessageListener>());
  const readToken = React.useEffectEvent(() => getAccessToken());

  React.useEffect(() => {
    if (status !== "authenticated" || !cohortId) return;

    let ws: WebSocket | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    let attempt = 0;
    let disposed = false;
    // Set once world gives a final answer (replaced, refused, sign out);
    // only `reconnect` or a change of session/cohort starts again.
    let stopped = false;
    // A refresh already failed to get us back in since the last admission.
    let refreshed = false;
    // Take the avatar on a fresh start (sign-in, launch, "Enter here"); once
    // in, every reconnect only takes it if it's free, so coming back from the
    // background or a dropped network never kicks out another device.
    let admitted = restartAs.current === "ifFree";
    restartAs.current = "take";
    // The last socket world let in. After a drop world holds the avatar for
    // it for a while; naming it on an ifFree reconnect gets the avatar back
    // rather than watching our own held avatar.
    let resumeId: string | null = null;
    // iOS suspends backgrounded apps, leaving sockets that look open but are
    // dead. Drop the connection in the background and reopen on return,
    // unless something holds the app running there, like a call you're in.
    let paused =
      AppState.currentState === "background" && !isHeldInBackground();
    // Went to the background with a hold keeping the socket open.
    let heldAway = false;
    // Asks the open socket to prove it's alive; set per socket by connect.
    let probeCurrent: () => void = () => {};
    let probeTimer: ReturnType<typeof setTimeout> | undefined;
    // Bumped by each connect and by teardown, so a token read that resolves
    // after a newer attempt (or after teardown) is dropped.
    let dial = 0;

    const scheduleRetry = () => {
      if (disposed || paused || stopped) return;
      retryTimer = setTimeout(() => void connect(), retryDelay(attempt));
      attempt += 1;
    };

    const stop = (next: "replaced" | "refused", reason: string) => {
      stopped = true;
      setConnection({ socket: null, status: next, closeReason: reason });
    };

    const signOut = (reason: string) => {
      stopped = true;
      void useSessionStore.getState().clearSession(reason);
    };

    const refreshThenConnect = (reason: string) => {
      if (refreshed) {
        signOut(reason);
        return;
      }
      void onRefresh()
        .catch(() => false)
        .then((ok) => {
          if (disposed || stopped) return;
          if (!ok) {
            // Transient failure; a rejected refresh has already signed out.
            scheduleRetry();
            return;
          }
          refreshed = true;
          if (!paused) void connect();
        });
    };

    const connect = async () => {
      const current = ++dial;
      // The token is saved after the session flips to authenticated, so it
      // can be missing for a moment; keep polling for it.
      let next: WebSocket;
      const enter = admitted ? "ifFree" : "take";
      try {
        const token = await readToken();
        if (current !== dial || disposed || paused || stopped) return;
        if (!token) {
          scheduleRetry();
          return;
        }
        const resume = enter === "ifFree" ? resumeId : null;
        next = createWebSocket(
          worldSocketUrl(url, { cohortId, enter, resume }),
          {
            Authorization: `Bearer ${token}`,
            ...(origin ? { Origin: origin } : {}),
          },
        );
      } catch (error) {
        // connect also runs from timers and listeners, where a throw would
        // escape as an unhandled error. Treat it as one more failed attempt.
        console.error("Failed to open world socket:", error);
        scheduleRetry();
        return;
      }
      ws = next;

      let heartbeat: ReturnType<typeof setInterval> | undefined;
      let awaitingReply = false;
      // Frames this socket has had from world.
      let framesHeard = 0;

      const handleClosed = (code: number, reason: string) => {
        clearInterval(heartbeat);
        clearTimeout(probeTimer);
        if (ws !== next) return;
        ws = null;

        switch (closeAction(code, reason)) {
          case "reconnect":
            setConnection(CONNECTING);
            scheduleRetry();
            return;
          case "refresh":
            setConnection(CONNECTING);
            refreshThenConnect(reason);
            return;
          case "replaced":
            // Another device took over. Come straight back as a watcher;
            // only an ifFree socket being replaced means we can't.
            if (enter === "ifFree") {
              stop("replaced", reason || "entered_elsewhere");
              return;
            }
            admitted = true;
            // The avatar is the other device's now, not held for us.
            resumeId = null;
            attempt = 0;
            setConnection(CONNECTING);
            void connect();
            return;
          case "stop":
            stop("refused", reason);
            return;
          case "signOut":
            signOut(reason);
            return;
        }
      };

      // `welcome` tells us the interval. Any frame proves the link is alive;
      // a whole interval with nothing back means it died without the OS
      // noticing, so drop it rather than wait for TCP to give up.
      const startHeartbeat = (seconds: number) => {
        clearInterval(heartbeat);
        if (seconds <= 0) return;
        heartbeat = setInterval(() => {
          if (ws !== next) {
            clearInterval(heartbeat);
            return;
          }
          if (awaitingReply) {
            next.onclose = null;
            next.close();
            handleClosed(ABNORMAL_CLOSURE, "");
            return;
          }
          awaitingReply = true;
          next.send(JSON.stringify({ type: "ping" }));
        }, seconds * 1000);
      };

      // A socket kept through the background can be dead while still
      // reading as open, and waiting for the heartbeat could take a whole
      // interval. Ask now, and drop it if nothing comes back in time.
      probeCurrent = () => {
        if (ws !== next || next.readyState !== WebSocket.OPEN) return;
        const heardBefore = framesHeard;
        next.send(JSON.stringify({ type: "ping" }));
        clearTimeout(probeTimer);
        probeTimer = setTimeout(() => {
          if (ws !== next || framesHeard > heardBefore) return;
          next.onclose = null;
          next.close();
          handleClosed(ABNORMAL_CLOSURE, "");
        }, RETURN_PROBE_MS);
      };

      next.onopen = () => {
        attempt = 0;
        setConnection({ socket: next, status: "open", closeReason: null });
      };
      // addEventListener, so consumers setting onmessage can't break it.
      next.addEventListener("message", (event) => {
        awaitingReply = false;
        framesHeard += 1;
        const message = parseServerMessage(event.data);
        if (!message) return;
        for (const listener of listeners.current) {
          try {
            listener(message);
          } catch (error) {
            // One bad subscriber mustn't stop the heartbeat or the others.
            console.error("World message listener failed:", error);
          }
        }
        // Parsing only checks `type`, so check the interval before trusting it.
        if (
          message.type === "welcome" &&
          typeof message.heartbeatSeconds === "number"
        ) {
          // Admitted: a later session_expired deserves a fresh refresh.
          refreshed = false;
          admitted = true;
          resumeId =
            typeof message.connectionId === "string"
              ? message.connectionId
              : null;
          startHeartbeat(message.heartbeatSeconds);
        }
      });
      // RN fires onerror before onclose, so onclose alone drives retries.
      next.onclose = (event) => handleClosed(event.code, event.reason);
    };

    const teardown = () => {
      dial += 1;
      clearTimeout(retryTimer);
      clearTimeout(probeTimer);
      retryTimer = undefined;
      if (!ws) return;
      const current = ws;
      // Detach first so the resulting onclose doesn't schedule a retry.
      ws = null;
      current.onopen = null;
      current.close();
    };

    // Away on purpose: `away` ends the calls too, so nothing keeps running
    // for a socket that's gone.
    const pause = () => {
      paused = true;
      heldAway = false;
      teardown();
      if (!stopped) setConnection(AWAY);
    };

    const resume = () => {
      paused = false;
      attempt = 0;
      if (stopped) return;
      setConnection(CONNECTING);
      void connect();
    };

    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "background") {
        if (isHeldInBackground()) heldAway = true;
        else pause();
      } else if (state === "active") {
        if (paused) {
          resume();
        } else if (heldAway) {
          // Held through the background, but the OS may still have cut it
          // without telling us: make sure it still answers.
          heldAway = false;
          probeCurrent();
        }
      }
    });

    // The last hold letting go while the app is away (the call ended, or
    // everyone else left it) closes the socket, as leaving the app would.
    const unsubscribeHolds = useBackgroundHoldStore.subscribe(
      ({ holds }, previous) => {
        if (AppState.currentState !== "background" || paused) return;
        if (holds.length === 0 && previous.holds.length > 0) pause();
      },
    );

    // Like coming back from the background: admitted and resumeId survive,
    // so the new socket resumes the avatar instead of watching it.
    rejoinCurrent.current = () => {
      if (disposed || stopped || paused || !admitted || !ws) return;
      teardown();
      attempt = 0;
      setConnection(CONNECTING);
      void connect();
    };

    if (paused) setConnection(AWAY);
    else void connect();

    return () => {
      disposed = true;
      rejoinCurrent.current = () => {};
      subscription.remove();
      unsubscribeHolds();
      teardown();
      setConnection(CONNECTING);
    };
  }, [status, url, origin, cohortId, generation]);

  /**
   * Starts over after replaced/refused. take (the default) claims the avatar,
   * as "Enter here" does; ifFree only claims it when nobody holds it.
   */
  const reconnect = React.useCallback((enter: EnterMode = "take") => {
    restartAs.current = enter;
    setGeneration((g) => g + 1);
  }, []);
  const rejoin = React.useCallback(() => rejoinCurrent.current(), []);
  const enabled = status === "authenticated" && cohortId !== null;

  const current = enabled ? connection : IDLE;
  const send = React.useCallback(
    (message: ClientMessage) => {
      const socket = current.socket;
      if (!socket || socket.readyState !== WebSocket.OPEN) return false;
      socket.send(JSON.stringify(message));
      return true;
    },
    [current.socket],
  );
  const subscribe = React.useCallback((listener: ServerMessageListener) => {
    listeners.current.add(listener);
    return () => {
      listeners.current.delete(listener);
    };
  }, []);

  const value = React.useMemo<WebSocketState>(
    () => ({ ...current, reconnect, rejoin, send, subscribe }),
    [current, reconnect, rejoin, send, subscribe],
  );

  return (
    <WebSocketContext.Provider value={value}>
      {children}
    </WebSocketContext.Provider>
  );
}
