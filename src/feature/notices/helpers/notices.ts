import type { NoticeDto } from "@services/notices";

import type { Notice, NoticeFilter } from "../types";

const DAY_MS = 24 * 60 * 60 * 1000;

const SCOPE_LABEL: Record<NoticeDto["scope"], string> = {
  campus: "Campus",
  cohort: "Your cohort",
  "cohort-track": "Your track",
  "mentorship-group": "Your mentorship group",
};

/**
 * A notice from the API, in the shape the wall shows. The API has no kind or
 * dates beyond when it was posted, so every notice is an announcement that
 * doesn't expire, and "new" means posted in the last day.
 */
export function toNotice(dto: NoticeDto, now = new Date()): Notice {
  const firstLine = dto.body.split("\n").find((line) => line.trim()) ?? "";

  return {
    id: dto.id,
    kind: "announcement",
    title: dto.title,
    subtitle: firstLine.trim()
      ? `${SCOPE_LABEL[dto.scope]} · ${firstLine.trim()}`
      : SCOPE_LABEL[dto.scope],
    pinned: dto.pinned,
    isNew: now.getTime() - new Date(dto.createdAt).getTime() < DAY_MS,
    postedAt: dto.createdAt,
  };
}

export function isExpired(notice: Notice, now = new Date()) {
  const end = notice.endsAt ?? notice.dueAt ?? notice.startsAt;
  return end ? new Date(end).getTime() < now.getTime() : false;
}

export function matchesFilter(notice: Notice, filter: NoticeFilter) {
  switch (filter) {
    case "pinned":
      return notice.pinned;
    case "deadlines":
      return notice.kind === "deadline";
    case "events":
      return notice.kind === "event";
    default:
      return true;
  }
}

export function formatDayParts(iso: string) {
  const d = new Date(iso);
  return {
    weekday: d.toLocaleDateString("en-US", { weekday: "short" }),
    day: String(d.getDate()),
  };
}

export function formatDaysLeft(iso: string, now = new Date()) {
  const days = Math.ceil((new Date(iso).getTime() - now.getTime()) / DAY_MS);
  if (days <= 0) return "DUE TODAY";
  return `${days} ${days === 1 ? "DAY" : "DAYS"} LEFT`;
}
