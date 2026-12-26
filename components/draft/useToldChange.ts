import { useLayoutEffect, useRef } from "react";
import { useCorrectionControls } from "./CorrectionProvider";

/**
 * `changed`, as the saved name changes under the open confirmation, unless it
 * becomes the new name. With a call on its way, nothing is said until the
 * answer.
 */
export function useToldChange(saved: string, chosen: string) {
  const { pending, setProblem } = useCorrectionControls();
  const told = useRef(saved);
  useLayoutEffect(() => {
    if (told.current === saved) return;
    told.current = saved;
    if (!pending) setProblem(saved === chosen ? null : "changed");
  }, [saved, chosen, pending, setProblem]);
}
