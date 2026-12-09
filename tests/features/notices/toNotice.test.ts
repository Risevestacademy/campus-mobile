import { toNotice } from "@features/notices/helpers";
import type { NoticeDto } from "@services/notices";

const NOW = new Date("2026-12-09T12:00:00.000Z");

function dto(overrides: Partial<NoticeDto> = {}): NoticeDto {
  return {
    id: "n1",
    authorId: "a1",
    scope: "campus",
    title: "Campus closed Friday",
    body: "The campus will be closed for maintenance.\nBack on Monday.",
    pinned: false,
    createdAt: "2026-12-09T08:00:00.000Z",
    updatedAt: "2026-12-09T08:00:00.000Z",
    attachments: [],
    ...overrides,
  };
}

test("an API notice becomes an announcement with its scope and first line", () => {
  expect(toNotice(dto(), NOW)).toEqual({
    id: "n1",
    kind: "announcement",
    title: "Campus closed Friday",
    subtitle: "Campus · The campus will be closed for maintenance.",
    pinned: false,
    isNew: true,
    postedAt: "2026-12-09T08:00:00.000Z",
  });
});

test.each([
  ["cohort", "Your cohort"],
  ["cohort-track", "Your track"],
  ["mentorship-group", "Your mentorship group"],
] as const)("a %s notice says who it is for", (scope, label) => {
  expect(toNotice(dto({ scope }), NOW).subtitle).toMatch(
    new RegExp(`^${label} · `),
  );
});

test("a notice with no body shows only its scope", () => {
  expect(toNotice(dto({ body: "  \n" }), NOW).subtitle).toBe("Campus");
});

test("a notice older than a day isn't new", () => {
  expect(
    toNotice(dto({ createdAt: "2026-12-07T12:00:00.000Z" }), NOW).isNew,
  ).toBe(false);
});

test("pinned carries over", () => {
  expect(toNotice(dto({ pinned: true }), NOW).pinned).toBe(true);
});
