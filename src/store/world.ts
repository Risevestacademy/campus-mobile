import type { Avatar, SpaceName } from "@shared/lib/generated/world-protocol";
import type { ServerMessage } from "@shared/lib/ws";
import React from "react";
import { create } from "zustand";
import { combine } from "zustand/middleware";
import { useShallow } from "zustand/react/shallow";

/**
 * Who is on campus, kept from `snapshot` plus the deltas after it. Positions
 * are left out on purpose: `moved` arrives every tick and would re-render
 * everything reading this store.
 */
export type Presence = Pick<
  Avatar,
  "userId" | "displayName" | "status" | "statusUntil" | "spaceKey"
>;

export type WorldState = {
  /** False until the first snapshot, and again while the socket is down. */
  ready: boolean;
  selfId: string | null;
  players: Record<string, Presence>;
  spaces: Record<string, SpaceName>;
  /**
   * avatar: this device stands for you on the map. watcher: another device
   * does, and this one only looks on. Null until `welcome`.
   */
  mode: "avatar" | "watcher" | null;
  /** Space keys locked in your cohort right now. */
  lockedSpaces: string[];
  /** Space keys whoever stands inside may lock: rooms, not open areas. */
  lockableSpaces: string[];
  /** Who is close enough to hear you, in a proximity space; else empty. */
  nearby: string[];
  /**
   * How the call for your space is heard, from its `call`. room: everybody
   * in the space hears everybody, and world sends no `nearby`. proximity:
   * only the people `nearby` names. Null where there's no call.
   */
  hearing: "room" | "proximity" | null;
};

const initialState: WorldState = {
  ready: false,
  selfId: null,
  mode: null,
  players: {},
  spaces: {},
  lockedSpaces: [],
  lockableSpaces: [],
  nearby: [],
  hearing: null,
};

function toPresence({
  userId,
  displayName,
  status,
  statusUntil,
  spaceKey,
}: Avatar) {
  return { userId, displayName, status, statusUntil, spaceKey };
}

function bySpaceKey(spaces: SpaceName[]) {
  return Object.fromEntries(spaces.map((space) => [space.spaceKey, space]));
}

/** Ignores unknown users, so a late update can't bring back someone who left. */
function patch(
  state: WorldState,
  userId: string,
  changes: Partial<Presence>,
): WorldState {
  const player = state.players[userId];
  if (!player) return state;
  return {
    ...state,
    players: { ...state.players, [userId]: { ...player, ...changes } },
  };
}

export function applyWorldMessage(
  state: WorldState,
  message: ServerMessage,
): WorldState {
  switch (message.type) {
    case "welcome":
      // First frame of a connection: its `call` says how this space is heard.
      return {
        ...state,
        selfId: message.userId,
        mode: message.mode,
        hearing: null,
      };
    case "call":
      return { ...state, hearing: message.call?.hearing ?? null };
    case "snapshot":
      return {
        ...state,
        ready: true,
        players: Object.fromEntries(
          message.players.map((p) => [p.userId, toPresence(p)]),
        ),
        spaces: bySpaceKey(message.spaces),
        lockedSpaces: message.lockedSpaces,
        lockableSpaces: message.lockableSpaces,
        // A new connection: world sends `nearby` again if it applies.
        nearby: [],
      };
    case "joined":
      return {
        ...state,
        players: {
          ...state.players,
          [message.player.userId]: toPresence(message.player),
        },
      };
    case "left": {
      if (!state.players[message.userId]) return state;
      const { [message.userId]: _left, ...players } = state.players;
      return { ...state, players };
    }
    case "statusChanged":
      return patch(state, message.userId, {
        status: message.status,
        statusUntil: message.until,
      });
    case "spaceChanged": {
      const next = patch(state, message.userId, { spaceKey: message.spaceKey });
      // Earshot belongs to the space you were in; a new one sends its own.
      return message.userId === state.selfId ? { ...next, nearby: [] } : next;
    }
    case "nearby":
      return { ...state, nearby: message.userIds };
    case "appearance":
      return patch(state, message.userId, {
        displayName: message.displayName,
      });
    case "spaces":
      return { ...state, spaces: bySpaceKey(message.spaces) };
    // An admin changed which spaces can be locked.
    case "lockableSpaces":
      return { ...state, lockableSpaces: message.spaceKeys };
    case "lockChanged": {
      const others = state.lockedSpaces.filter(
        (key) => key !== message.spaceKey,
      );
      return {
        ...state,
        lockedSpaces: message.locked ? [...others, message.spaceKey] : others,
      };
    }
    // A watcher is in no call, so nobody is in earshot of it.
    case "replaced":
      return {
        ...state,
        ready: false,
        mode: "watcher",
        nearby: [],
        hearing: null,
      };
    // Another device took over, but this socket stays open to look on.
    case "watching":
      return { ...state, mode: "watcher", nearby: [], hearing: null };
    default:
      return state;
  }
}

export const useWorldStore = create(
  combine(initialState, (set) => ({
    apply: (message: ServerMessage) =>
      set((state) => applyWorldMessage(state, message)),
    /** Keeps the last list on screen until the next snapshot replaces it. */
    markStale: () => set({ ready: false }),
    reset: () => set(initialState),
  })),
);

export const useCampusCount = () =>
  useWorldStore((state) => Object.keys(state.players).length);

export const useWorldReady = () => useWorldStore((state) => state.ready);

/** Another device stands for you on the map; this one only looks on. */
export const useIsWatching = () =>
  useWorldStore((state) => state.mode === "watcher");

/**
 * Watching, but nobody stands for you: the device that did has left. World
 * never hands the avatar to a watcher on its own.
 */
export const isStandingEmpty = (state: WorldState) =>
  state.mode === "watcher" &&
  state.ready &&
  state.selfId !== null &&
  !state.players[state.selfId];

export const useStandingEmpty = () => useWorldStore(isStandingEmpty);

export const useMySpace = () =>
  useWorldStore((state) => {
    const key = state.selfId
      ? state.players[state.selfId]?.spaceKey
      : undefined;
    if (!key) return undefined;
    return state.spaces[key];
  });

/**
 * The name of the space somebody is in, or undefined while they're not on
 * campus (or before the first snapshot).
 */
export const useSpaceOf = (userId: string | undefined) =>
  useWorldStore((state) => {
    const key = userId ? state.players[userId]?.spaceKey : undefined;
    if (!key) return undefined;
    return state.spaces[key]?.name ?? key;
  });

export const useMyStatus = () =>
  useWorldStore((state) =>
    state.selfId ? state.players[state.selfId]?.status : undefined,
  );

/** When a status you chose for a while ends, as an ISO timestamp; else null. */
export const useMyStatusUntil = () =>
  useWorldStore((state) =>
    state.selfId ? (state.players[state.selfId]?.statusUntil ?? null) : null,
  );

/**
 * Who is around you: everyone within earshot as one conversation, and
 * everyone else standing in your space. You're never in either list.
 *
 * In a whole-room space everybody in it hears everybody, so they're all in
 * earshot; world sends no `nearby` there. In a proximity space, earshot is
 * whoever `nearby` names.
 */
export function useAroundMe() {
  const { players, nearby, selfId, spaces, hearing } = useWorldStore(
    useShallow((state) => ({
      players: state.players,
      nearby: state.nearby,
      selfId: state.selfId,
      spaces: state.spaces,
      hearing: state.hearing,
    })),
  );

  return React.useMemo(() => {
    const me = selfId ? players[selfId] : undefined;
    const others = me
      ? Object.values(players).filter(
          (player) =>
            player.userId !== selfId && player.spaceKey === me.spaceKey,
        )
      : [];
    const earshot =
      hearing === "room"
        ? others
        : nearby
            .filter((id) => id !== selfId)
            .map((id) => players[id])
            .filter((player): player is Presence => player !== undefined);
    const heard = new Set(earshot.map((player) => player.userId));
    const inMySpace = others.filter((player) => !heard.has(player.userId));

    return {
      space: me ? spaces[me.spaceKey] : undefined,
      earshot,
      inMySpace,
    };
  }, [players, nearby, selfId, spaces, hearing]);
}
