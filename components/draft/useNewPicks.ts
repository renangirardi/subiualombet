import { useEffect, useState } from "react";
import { allTold, stillTold, untoldPicks } from "@/lib/draft/announcement";
import type { Shown } from "@/lib/draft/liveBoard";

/**
 * The other friends' picks yet to be told, and whether their announcement is
 * to be drawn. While `held`, by another dialog, it waits.
 */
export function useNewPicks(board: Shown, held: boolean) {
  // What a page is loaded with counts as told.
  const [told, setTold] = useState(() => allTold(board));
  const kept = stillTold(told, board);
  if (kept !== told) setTold(kept);
  const picks = untoldPicks(kept, board);

  const wanted = !held && picks.length > 0;
  const [open, setOpen] = useState(false);
  if (open && !wanted) setOpen(false);
  // Later than wanted: a dialog that just closed moves the focus in an effect,
  // which must come before the announcement takes it.
  useEffect(() => {
    if (!wanted) return;
    let still = true;
    // After every effect of this draw, the parents' ones included.
    queueMicrotask(() => {
      if (still) setOpen(true);
    });
    return () => {
      still = false;
    };
  }, [wanted]);

  const close = () => setTold(allTold(board));
  return { picks, open: open && wanted, close };
}
