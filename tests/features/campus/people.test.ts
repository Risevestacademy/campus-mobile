import {
  describePeople,
  type PeopleStyle,
  toAvatars,
} from "@features/campus/helpers/people";
import type { SpacePerson } from "@features/campus/types";

const you: SpacePerson = { id: "me", name: "Dee", isYou: true };
const person = (name: string): SpacePerson => ({
  id: name.toLowerCase(),
  name,
  isYou: false,
});
const ada = person("Ada");
const bo = person("Bo");
const cy = person("Cy");
const eve = person("Eve");

describe("describePeople", () => {
  it.each<[PeopleStyle, SpacePerson[], string]>([
    ["list", [], "Nobody here"],
    ["list", [you], "Just you"],
    ["list", [you, ada], "You, Ada"],
    ["list", [you, ada, bo, cy], "You, Ada +2"],
    ["sentence", [], "Nobody is here"],
    ["sentence", [you], "Just you"],
    ["sentence", [you, ada], "You and Ada"],
    ["sentence", [ada, bo, cy], "Ada, Bo and 1 other"],
    ["sentence", [ada, bo, cy, eve], "Ada, Bo and 2 others"],
    ["lead", [], "Nobody's in yet"],
    ["lead", [you], "You"],
    ["lead", [ada], "Ada"],
    ["lead", [ada, bo], "Ada + 1 other"],
    ["lead", [ada, bo, cy], "Ada + 2 others"],
  ])("%s: %j says %s", (style, people, expected) => {
    expect(describePeople(people, style)).toBe(expected);
  });
});

describe("toAvatars", () => {
  it("keeps each person's own id, with their initial", () => {
    expect(toAvatars([you, ada])).toEqual([
      { id: "me", placeholder: "D" },
      { id: "ada", placeholder: "A" },
    ]);
  });
});
