// import { components } from '@core/api/generated/schema';

import { Status } from "./lib/generated/world-protocol";

export type ActivityStatus = Status;

export type ProjectLinkType = "design" | "repo" | "demo" | "docs";

export type ProjectLink = {
  link: string;
  type: ProjectLinkType;
};

/** Something a member is working on, and maybe pinned to their desk. */
export type Project = {
  id: string;
  title: string;
  description: string;
  statusText: string;
  links: ProjectLink[];
  isPinned: boolean;
};
