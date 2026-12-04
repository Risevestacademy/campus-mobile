import { components } from "@core/api/generated/schema";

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

export type { Project, ProjectLink, ProjectLinkType } from "@shared/types";
