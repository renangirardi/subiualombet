import { useState } from "react";

/**
 * Forgets a message at the first change of turn or of draft after it appeared.
 * `turn` names both, and is absent where the page does not change by itself.
 */
export function useMessageLife(
  told: boolean,
  turn: string | undefined,
  forget: () => void,
) {
  const [since, setSince] = useState<string | null>(null);
  const now = told ? (turn ?? null) : null;
  if (now === null || since === null) {
    if (since !== now) setSince(now);
  } else if (since !== now) {
    setSince(null);
    forget();
  }
}
