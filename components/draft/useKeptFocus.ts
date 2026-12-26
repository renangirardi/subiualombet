import { useLayoutEffect, useRef, type RefObject } from "react";

/**
 * When the focused control of the dialog around `field` is removed, as the
 * names or what they offer change, focus goes to `field` and not to the
 * document. Focus that is on something is never taken.
 */
export function useKeptFocus(field: RefObject<HTMLInputElement | null>) {
  const held = useRef<Node | null>(null);

  useLayoutEffect(() => {
    const box = field.current?.closest("dialog");
    if (!box) return;
    const hold = (event: FocusEvent) => {
      held.current = event.target as Node;
    };
    // Left by the friend if it is still there afterwards, without the focus. A
    // removal is not, nor is the whole window losing it to another one.
    const leave = (event: FocusEvent) => {
      const left = event.target as Node;
      queueMicrotask(() => {
        const moved = left.isConnected && document.activeElement !== left;
        if (moved && held.current === left) held.current = null;
      });
    };
    box.addEventListener("focusin", hold);
    box.addEventListener("focusout", leave);
    return () => {
      box.removeEventListener("focusin", hold);
      box.removeEventListener("focusout", leave);
    };
  }, [field]);

  // After every draw: any of them may have removed it.
  useLayoutEffect(() => {
    if (!held.current || held.current.isConnected) return;
    held.current = null;
    const on = document.activeElement;
    const box = field.current?.closest("dialog");
    if (on === document.body || on === box) field.current?.focus();
  });
}
