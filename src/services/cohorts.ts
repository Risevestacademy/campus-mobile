import { client } from "@core/api";
import { unwrap } from "@core/api/error";
import { components, paths } from "@core/api/generated/schema";

export type CohortDto = components["schemas"]["CohortResponseDto"];

type CohortsPage =
  paths["/v1/cohorts"]["get"]["responses"]["200"]["content"]["application/json"];

export class CohortsService {
  /** Every cohort, newest first. Admin only. */
  static async list(perPage = 100): Promise<CohortsPage> {
    return unwrap<CohortsPage>(
      client.GET("/v1/cohorts", { params: { query: { perPage } } }),
    );
  }
}
