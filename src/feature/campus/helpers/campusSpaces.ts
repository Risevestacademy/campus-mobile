import type { WorldState } from "@store/world";

import type {
  LiveMeetingItem,
  Space,
  SpaceFilter,
  SpacePerson,
  SpaceStatus,
} from "../types";
import { describePeople } from "./people";

/** The corridors and grounds: everywhere outside a drawn space. */
const CORRIDORS = "_default";

/**
 * The meetings on now that are held in a space on your campus, by space key.
 * A video call outside campus has no space, so it doesn't count.
 */
function meetingsBySpace(live: LiveMeetingItem[]) {
  const bySpace = new Map<string, string>();
  for (const meeting of live) {
    if (meeting.join?.kind !== "campus") continue;
    // Two at once in one room: the first named is enough to say it's live.
    if (!bySpace.has(meeting.join.spaceKey)) {
      bySpace.set(meeting.join.spaceKey, meeting.title);
    }
  }
  return bySpace;
}

/**
 * Every space on the map as the spaces list shows it: its name, who is in
 * it and whether it's locked, from world; whether a meeting is on there now,
 * from your calendar. World doesn't say what a space is for, so a space that
 * can be locked counts as private and the rest as common. The corridors are
 * left out: they're not somewhere you'd go.
 */
export function toCampusSpaces(
  world: Pick<
    WorldState,
    "spaces" | "players" | "lockedSpaces" | "lockableSpaces" | "selfId"
  >,
  live: LiveMeetingItem[] = [],
): Space[] {
  // Everybody by space: you first, then the rest by name.
  const peopleIn = new Map<string, SpacePerson[]>();
  for (const player of Object.values(world.players)) {
    const people = peopleIn.get(player.spaceKey) ?? [];
    people.push({
      id: player.userId,
      name: player.displayName ?? "Someone",
      isYou: player.userId === world.selfId,
    });
    peopleIn.set(player.spaceKey, people);
  }
  const yourSpace = world.selfId
    ? world.players[world.selfId]?.spaceKey
    : undefined;
  const locked = new Set(world.lockedSpaces);
  const lockable = new Set(world.lockableSpaces);
  const meetings = meetingsBySpace(live);

  return Object.values(world.spaces)
    .filter((space) => space.spaceKey !== CORRIDORS)
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((space) => {
      const people = (peopleIn.get(space.spaceKey) ?? []).sort(
        (a, b) =>
          Number(b.isYou) - Number(a.isYou) || a.name.localeCompare(b.name),
      );
      const youAreHere = yourSpace === space.spaceKey;
      const isLocked = locked.has(space.spaceKey);
      const meeting = meetings.get(space.spaceKey);
      const status: SpaceStatus = meeting
        ? "live"
        : isLocked
          ? "locked"
          : people.length > 0
            ? "occupied"
            : "empty";
      const subtitle = [
        meeting,
        isLocked && "Locked",
        describePeople(people, "list"),
      ]
        .filter(Boolean)
        .join(" · ");
      return {
        key: space.spaceKey,
        title: space.name,
        subtitle,
        people,
        youAreHere,
        ...(meeting ? { meeting } : {}),
        participants: people.length,
        live: meeting !== undefined,
        locked: isLocked,
        status,
        type: lockable.has(space.spaceKey) ? "private" : "common",
      };
    });
}

/**
 * Whether `space` belongs under `filter` and matches the search `query`: by
 * its name, the meeting on there, or somebody in it. Not by the subtitle,
 * whose "Nobody here" would match "bo".
 */
export function matchesSpace(space: Space, filter: SpaceFilter, query: string) {
  const q = query.trim().toLowerCase();
  const matchesQuery =
    q === "" ||
    space.title.toLowerCase().includes(q) ||
    (space.meeting?.toLowerCase().includes(q) ?? false) ||
    // Not "You": your own name isn't how you'd look for a room.
    space.people.some(
      (person) => !person.isYou && person.name.toLowerCase().includes(q),
    );
  return matchesQuery && matchesFilter(space, filter);
}

/** Each filter tests its own fact: a locked room with a meeting on is both. */
function matchesFilter(space: Space, filter: SpaceFilter) {
  switch (filter) {
    case "all":
      return true;
    case "live":
      return space.live;
    case "locked":
      return space.locked;
    case "occupied":
      return space.participants > 0;
    case "empty":
      return space.participants === 0;
  }
}
