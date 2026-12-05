import { useCohortStore } from "@store/cohort";
import { useSessionStore } from "@store/session";
import React from "react";

import { useMe } from "./useMe";

export type CohortPlace = {
  cohortId: string;
  role: string;
  cohort?: { name: string; code: string };
};

const NONE: CohortPlace[] = [];

const PREVIEW_COHORT: CohortPlace = {
  cohortId: "preview-cohort",
  role: "student",
  cohort: { name: "Preview cohort", code: "PREVIEW" },
};
const PREVIEW = __DEV__ && process.env.EXPO_PUBLIC_PREVIEW_COHORTS === "1";

export function useActiveCohort() {
  const signedIn = useSessionStore((state) => state.status === "authenticated");
  const { data: me } = useMe({ enabled: signedIn });
  const chosen = useCohortStore((state) => state.activeCohortId);
  const setActive = useCohortStore((state) => state.setActive);

  const memberships = React.useMemo(() => {
    const real: CohortPlace[] = me?.memberships?.length
      ? me.memberships
      : me?.membership
        ? [me.membership]
        : NONE;
    return PREVIEW && real.length === 1 ? [...real, PREVIEW_COHORT] : real;
  }, [me]);
  const active =
    memberships.find((place) => place.cohortId === chosen) ??
    memberships[0] ??
    null;

  return {
    memberships,
    active,
    cohortId: active?.cohortId ?? null,
    setActive,
  };
}
