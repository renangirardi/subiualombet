import { useEffect, useState } from "react";

export type FocusRequest = { move: () => void; onlyIfLost?: boolean };

/** Moves focus once the render that asked for it is on the page. */
export function useFocusRequest() {
  const [request, setRequest] = useState<FocusRequest | null>(null);
  useEffect(() => {
    if (!request) return;
    // Only if it was lost: the friend may have moved somewhere else.
    if (request.onlyIfLost && document.activeElement !== document.body) return;
    request.move();
  }, [request]);
  return setRequest;
}
