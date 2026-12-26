import { useState } from "react";

/**
 * The correction's search text, which starts with the saved name: while it has
 * that name it follows it, and other text stays.
 */
export function useFollowedText(saved: string) {
  const [typed, setTyped] = useState(saved);
  const [seen, setSeen] = useState(saved);
  if (seen !== saved) {
    setSeen(saved);
    if (typed === seen) setTyped(saved);
  }
  return [typed, setTyped] as const;
}
