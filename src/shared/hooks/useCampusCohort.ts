import { type CohortDto, CohortsService } from "@services/cohorts";
import { useSessionStore } from "@store/session";
import { useQuery } from "@tanstack/react-query";

import { useMe } from "./useMe";

type SignedInUser = NonNullable<
  NonNullable<ReturnType<typeof useMe>["data"]>["user"]
>;
type SystemRole = SignedInUser["systemRole"];

const cohortKeys = { all: ["cohorts", "all"] as const };

const STATUS_ORDER: CohortDto["status"][] = ["active", "upcoming", "completed"];

/** Admins and super admins: world admits them into any cohort. */
function hasAdminPowers(role: SystemRole | undefined): boolean {
  return role === "admin" || role === "super_admin";
}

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
 * is no cohort to enter. `failed` means it couldn't be found out, which is not
 * the same as having no cohort.
 */
export function useCampusCohort() {
  const signedIn = useSessionStore((state) => state.status === "authenticated");
  const meQuery = useMe({ enabled: signedIn });
  const me = meQuery.data;

  const isAdmin = hasAdminPowers(me?.user?.systemRole);
  const ownCohortId = me?.membership?.cohortId ?? null;
  const needsAdminCohort = signedIn && isAdmin && ownCohortId === null;

  const adminCohorts = useQuery({
    queryKey: cohortKeys.all,
    queryFn: () => CohortsService.list(),
    enabled: needsAdminCohort,
    select: (page) => pickAdminCohort(page.items),
  });

  const cohortId =
    ownCohortId ?? (needsAdminCohort ? (adminCohorts.data?.id ?? null) : null);
  const failed =
    signedIn && (meQuery.isError || (needsAdminCohort && adminCohorts.isError));
  const loading =
    signedIn &&
    !failed &&
    (meQuery.isPending || (needsAdminCohort && adminCohorts.isPending));

  const retry = () => {
    if (meQuery.isError) void meQuery.refetch();
    if (adminCohorts.isError) void adminCohorts.refetch();
  };
  const retrying = meQuery.isRefetching || adminCohorts.isRefetching;

  return { cohortId, isAdmin, loading, failed, retry, retrying };
}
