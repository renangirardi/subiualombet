import { useLayoutEffect, useRef, useState } from "react";
import { cleanPickName } from "@/lib/draft/pickName";
import { useCorrectionControls } from "./CorrectionProvider";

/**
 * The correction field's text, as the saved name changes under the open dialog:
 * an untouched field follows it, and other text stays, with `changed` unless it
 * is the new name. With a call on its way, nothing is said until the answer.
 */
export function useFollowedText(saved: string) {
  const [typed, setTyped] = useState(saved);
  const [seen, setSeen] = useState(saved);
  if (seen !== saved) {
    setSeen(saved);
    if (typed === seen) setTyped(saved);
  }

  const { pending, setProblem } = useCorrectionControls();
  const told = useRef(saved);
  useLayoutEffect(() => {
    if (told.current === saved) return;
    told.current = saved;
    if (pending) return;
    const cleaned = cleanPickName(typed);
    const isSaved = cleaned.problem === null && cleaned.name === saved;
    setProblem(isSaved ? null : "changed");
  }, [saved, typed, pending, setProblem]);

  return [typed, setTyped] as const;
}
