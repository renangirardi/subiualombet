import { useLayoutEffect, useRef, type RefObject } from "react";

/** For a list outside a dialog. */
type Page = {
  /** What holds the field and the names. It is always on the page. */
  box: RefObject<HTMLElement | null>;
  /** Takes the focus when the field is gone too. */
  fallback: RefObject<HTMLElement | null>;
};

/**
 * When the focused control of the dialog around `field`, or of the page's `box`,
 * is removed, as the names or what they offer change, focus goes to `field` and
 * not to the document. Focus that is on something is never taken.
 */
export function useKeptFocus(
  field: RefObject<HTMLInputElement | null>,
  { box: around, fallback }: Partial<Page> = {},
) {
  const held = useRef<Node | null>(null);

  useLayoutEffect(() => {
    const box = around ? around.current : field.current?.closest("dialog");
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
  }, [field, around]);

  // After every draw: any of them may have removed it.
  useLayoutEffect(() => {
    if (!held.current || held.current.isConnected) return;
    held.current = null;
    const on = document.activeElement;
    const dialog = field.current?.closest("dialog");
    if (on !== document.body && on !== dialog) return;
    (field.current ?? fallback?.current)?.focus();
  });
}
