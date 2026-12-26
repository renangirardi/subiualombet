import { useCallback, useEffect, useState, type RefObject } from "react";
import type { PickResult } from "@/lib/draft/draftState";
import {
  listClosing,
  type ListedTurn,
  type ShownTurn,
} from "@/lib/draft/listClosing";
import { focusTurnLine } from "./focusHeading";

type Options = {
  /** Given where the page changes by itself. */
  shown: ShownTurn | undefined;
  /** The button that opens the list. */
  button: RefObject<HTMLButtonElement | null>;
  /** Told what closed the list, when an update did. */
  tell: (problem: PickResult["problem"]) => void;
};

/**
 * Whether the list of names is open, and for which turn. It is kept apart from
 * the list, which goes with its turn, so that closing can be told.
 */
export function usePickList({ shown, button, tell }: Options) {
  const [listed, setListed] = useState<ListedTurn | null>(null);
  // A new object at each closing that moves the focus.
  const [left, setLeft] = useState<{ toButton: boolean } | null>(null);

  const closing = listed && shown ? listClosing(listed, shown) : null;
  if (closing) {
    setListed(null);
    setLeft({ toButton: false });
    tell(closing.problem);
  }

  useEffect(() => {
    if (!left) return;
    if (left.toButton) button.current?.focus();
    // No update calls for a scroll.
    else focusTurnLine({ preventScroll: true });
  }, [left, button]);

  const close = useCallback(() => setListed(null), []);
  const back = useCallback(() => {
    setListed(null);
    setLeft({ toButton: true });
  }, []);

  return { listed, open: setListed, close, back };
}
