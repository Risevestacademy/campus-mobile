import type { SpacePerson } from "../types";

/**
 * list: "You, Ada +2", for rows. sentence: "You, Ada and 2 others", for a
 * space's page. lead: "Ada + 3 others", one name and a count, for a card.
 */
export type PeopleStyle = "list" | "sentence" | "lead";

const NOBODY: Record<PeopleStyle, string> = {
  list: "Nobody here",
  sentence: "Nobody is here",
  lead: "Nobody's in yet",
};

const others = (count: number) =>
  `${count} ${count === 1 ? "other" : "others"}`;

/** Who is in a space, in one of the app's three ways of saying it. */
export function describePeople(people: SpacePerson[], style: PeopleStyle) {
  if (people.length === 0) return NOBODY[style];
  const names = people.map((person) => (person.isYou ? "You" : person.name));
  if (people.length === 1) {
    return people[0]!.isYou && style !== "lead" ? "Just you" : names[0]!;
  }
  switch (style) {
    case "list": {
      const more = names.length - 2;
      const shown = names.slice(0, 2).join(", ");
      return more > 0 ? `${shown} +${more}` : shown;
    }
    case "sentence":
      return names.length === 2
        ? names.join(" and ")
        : `${names[0]}, ${names[1]} and ${others(names.length - 2)}`;
    case "lead":
      return `${names[0]} + ${others(names.length - 1)}`;
  }
}

/** The people as MultiAvatar wants them: their own ids, first initials. */
export function toAvatars(people: SpacePerson[]) {
  return people.map((person) => ({
    id: person.id,
    placeholder: person.name.slice(0, 1).toUpperCase(),
  }));
}
