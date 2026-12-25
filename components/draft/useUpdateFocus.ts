import { useCallback, useRef } from "react";
import { focusTurnLine } from "./focusHeading";

/**
 * Moves focus, without scrolling, when a change the friend did not make removed
 * the focused element: to where `move` says, a constant. `remember` goes before
 * such a change,
 * and `restore` once it is drawn. An open dialog holds the focus on its own
 * field or buttons, which no change removes while it stays open.
 */
export function useUpdateFocus(move = focusTurnLine) {
  const focused = useRef<Element | null>(null);

  const remember = useCallback(() => {
    const element = document.activeElement;
    focused.current = element === document.body ? null : element;
  }, []);

  const restore = useCallback(() => {
    const element = focused.current;
    focused.current = null;
    if (!element || element.isConnected) return;
    move({ preventScroll: true });
  }, [move]);

  return { remember, restore };
}
