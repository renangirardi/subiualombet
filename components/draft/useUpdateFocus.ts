import { useCallback, useRef } from "react";
import { focusTurnLine } from "./focusHeading";

/**
 * Moves focus, without scrolling, when a change the friend did not make removed
 * the focused element. Call `remember` before the change is drawn and
 * `restore` after it. `move` picks the target; pass the same function on every
 * render, so that `restore` stays the same too. It never takes focus that is on
 * something: an open dialog that lost its focused control has already moved it
 * (`useKeptFocus`), and one that a change closes moves it itself.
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
    const on = document.activeElement;
    if (on && on !== document.body) return;
    move({ preventScroll: true });
  }, [move]);

  return { remember, restore };
}
