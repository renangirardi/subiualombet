import { useCallback, useRef } from "react";
import { focusTurnLine } from "./focusHeading";

/**
 * Moves focus to the turn line, without scrolling, when a change the friend did
 * not make removed the focused element and no dialog is open. `remember` goes
 * before such a change, and `restore` once it is drawn.
 */
export function useUpdateFocus() {
  const focused = useRef<Element | null>(null);

  const remember = useCallback(() => {
    const element = document.activeElement;
    focused.current = element === document.body ? null : element;
  }, []);

  const restore = useCallback(() => {
    const element = focused.current;
    focused.current = null;
    if (!element || element.isConnected) return;
    if (!document.querySelector("dialog[open]")) {
      focusTurnLine({ preventScroll: true });
    }
  }, []);

  return { remember, restore };
}
