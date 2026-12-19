import { getFreshAccessToken, refreshSession } from "@core/api";
import config from "@core/config";
import { WebSocketProvider } from "@shared/components/providers/ws";
import { useCampusCohort } from "@shared/hooks/useCampusCohort";
import type { ReactNode } from "react";

import { useClaimEmptyAvatar } from "./useClaimEmptyAvatar";
import { useStaffNotices } from "./useStaffNotices";
import { useWorldSync } from "./useWorldSync";

function WorldSync() {
  useWorldSync();
  useClaimEmptyAvatar();
  useStaffNotices();
  return null;
}

/** Connects to world once signed in with a cohort, and keeps the world store fed. */
export function RealtimeProvider({ children }: { children: ReactNode }) {
  const { cohortId } = useCampusCohort();

  return (
    <WebSocketProvider
      url={config.worldUrl}
      cohortId={cohortId}
      origin={config.webOrigin}
      getAccessToken={getFreshAccessToken}
      refreshSession={refreshSession}
    >
      <WorldSync />
      {children}
    </WebSocketProvider>
  );
}
