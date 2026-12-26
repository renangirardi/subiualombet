import { useCallback, useEffect, useRef, useState } from "react";

/** As the confirmations' `useStalled`: after this, the call no longer holds. */
const STALLED_AFTER_MS = 10_000;

/**
 * The one registration on its way, kept apart from the list, which may close
 * and open again meanwhile. `start` returns what ends this call's hold, or null
 * while another holds. A call with no answer lets go by itself; it goes on.
 */
export function useRegistrationCall() {
  const [call, setCall] = useState<object | null>(null);
  // Read at once: a second press may come before the next render.
  const holding = useRef<object | null>(null);

  const release = useCallback((ended: object) => {
    if (holding.current !== ended) return;
    holding.current = null;
    setCall(null);
  }, []);

  useEffect(() => {
    if (!call) return;
    const timer = setTimeout(() => release(call), STALLED_AFTER_MS);
    return () => clearTimeout(timer);
  }, [call, release]);

  const start = useCallback(() => {
    if (holding.current) return null;
    const started = {};
    holding.current = started;
    setCall(started);
    return () => release(started);
  }, [release]);

  return { sending: call !== null, start };
}
