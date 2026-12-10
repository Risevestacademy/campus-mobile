import { type CohortDto, CohortsService } from "@services/cohorts";
import { useSessionStore } from "@store/session";
import { useQuery } from "@tanstack/react-query";

import { useMe } from "./useMe";

const STATUS_ORDER: CohortDto["status"][] = ["active", "upcoming", "completed"];

/** The cohort an admin enters: the newest active one, else the newest. */
export function pickAdminCohort(cohorts: CohortDto[]): CohortDto | null {
  for (const status of STATUS_ORDER) {
    const match = cohorts.find((cohort) => cohort.status === status);
    if (match) return match;
  }
  return null;
}

/**
 * The cohort campus opens in. A member enters their own cohort. Admins belong
 * to none, but campus is theirs too, so they enter one picked from every
 * cohort. `loading` is true until that's known; `cohortId` is null when there
 * is no cohort to enter.
 */
export function useCampusCohort() {
  const signedIn = useSessionStore((state) => state.status === "authenticated");
  const { data: me, isPending: meLoading } = useMe({ enabled: signedIn });

  const role = me?.user?.systemRole;
  const isAdmin = role !== undefined && role !== "user";
  const ownCohortId = me?.membership?.cohortId ?? null;
  const needsAdminCohort = signedIn && isAdmin && ownCohortId === null;

  const adminCohorts = useQuery({
    queryKey: ["cohorts", "all"],
    queryFn: () => CohortsService.list(),
    enabled: needsAdminCohort,
    select: (page) => pickAdminCohort(page.items),
  });

  const cohortId =
    ownCohortId ?? (needsAdminCohort ? (adminCohorts.data?.id ?? null) : null);
  const loading =
    signedIn && (meLoading || (needsAdminCohort && adminCohorts.isPending));

  return { cohortId, isAdmin, loading };
}
