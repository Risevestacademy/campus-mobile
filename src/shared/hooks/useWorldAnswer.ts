import { awaitWorldAnswer } from "@shared/lib/worldRequests";
import React from "react";

/**
 * `awaitWorldAnswer` for a component: once it's gone, a refusal is no longer
 * reported.
 */
export function useWorldAnswer() {
  const ignores = React.useRef<(() => void)[]>([]);

  React.useEffect(
    () => () => {
      for (const ignore of ignores.current) ignore();
      ignores.current = [];
    },
    [],
  );

  return React.useCallback(
    (...request: Parameters<typeof awaitWorldAnswer>) => {
      ignores.current.push(awaitWorldAnswer(...request));
    },
    [],
  );
}
