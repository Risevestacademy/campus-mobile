/**
 * private: a room whoever is inside may lock. common: an open area. World
 * doesn't say what a space is for; that's admin-only on campus-api.
 */
export type SpaceType = "private" | "common";

/**
 * What a space's badge shows first: live, else locked, else occupied or
 * empty. For display only: a space can be live and locked at once, so
 * decisions and filters read `live`, `locked` and `participants`.
 */
export type SpaceStatus = "live" | "locked" | "occupied" | "empty";

/** Somebody in a space. `isYou` marks you, shown as "You", first. */
export type SpacePerson = { id: string; name: string; isYou: boolean };

/** A space on the map, as the spaces list shows it. */
export type Space = {
  /** The world `spaceKey`: what to open or walk to. */
  key: string;
  title: string;
  /** Who is in it, and whether it's locked. */
  subtitle: string;
  /** The people in it, you first when you're one of them. */
  people: SpacePerson[];
  /** You're standing in it. */
  youAreHere: boolean;
  /** The meeting on there now, when it's live. */
  meeting?: string;
  participants: number;
  /** A meeting on your calendar is being held there now. */
  live: boolean;
  /** Shut in your cohort right now: getting in means asking. */
  locked: boolean;
  status: SpaceStatus;
  type: SpaceType;
};

/** A list filter; each matches its own fact, so one space can be in several. */
export type SpaceFilter = "all" | SpaceStatus;
