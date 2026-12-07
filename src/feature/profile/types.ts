import { components } from "@core/api/generated/schema";

import type { ProjectLinkType } from "./helpers/links";

export type ProfileSchema = components["schemas"]["OwnProfileDto"];

export type MemberProfileSchema = components["schemas"]["ProfileCardDto"];

export type UpdateProfileSchema = components["schemas"]["UpdateProfileDto"];

/** Editable profile values, with nulls from the API normalised to "". */
export type ProfileFields = {
  firstName: string;
  lastName: string;
  displayName: string;
  phone: string;
  bio: string;
};

export type ProfileField = keyof ProfileFields;

export type { ProjectLinkType };

export type ProjectLink = {
  link: string;
  type: ProjectLinkType;
};

/** Something you're working on, and maybe pinned to your desk. */
export type Project = {
  id: string;
  title: string;
  description: string;
  statusText: string;
  links: ProjectLink[];
  isPinned: boolean;
};
