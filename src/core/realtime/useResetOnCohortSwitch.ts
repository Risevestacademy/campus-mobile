import { useActiveCohort } from "@shared/hooks/useActiveCohort";
import { DESKS_QUERY_KEY } from "@shared/hooks/useDesks";
import { useChatStore } from "@store/chat";
import { useWorldStore } from "@store/world";
import { useQueryClient } from "@tanstack/react-query";
import React from "react";

export function useResetOnCohortSwitch() {
  const { cohortId } = useActiveCohort();
  const queryClient = useQueryClient();
  const previous = React.useRef(cohortId);

  React.useEffect(() => {
    const was = previous.current;
    previous.current = cohortId;
    if (!was || !cohortId || was === cohortId) return;
    useWorldStore.getState().reset();
    useChatStore.getState().reset();
    queryClient.removeQueries({ queryKey: DESKS_QUERY_KEY });
  }, [cohortId, queryClient]);
}
