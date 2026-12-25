import { useCallback, useState } from "react";
import type { DraftId, UndoResult } from "@/lib/draft/draftState";
import { ORDER_TITLE_ID, START_TITLE_ID } from "./titleIds";
import { useConfirmedAction } from "./useConfirmedAction";

type Action = (formData: FormData) => Promise<UndoResult>;

type Outcome = UndoResult & { year: number };

/**
 * The undo of a draft, confirmed first. `confirming` is the draft asked about,
 * even if the page shows another by now; `shownYear` is the year of the order
 * on screen. `problem` is what to tell about that order, or null.
 */
export function useDraftUndo(action: Action, shownYear: number | undefined) {
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const undone = outcome !== null && outcome.problem === null;

  // After an undo, the start's heading; otherwise the undo button. Either
  // stands in for the other when it is not on the page.
  const focusOutcome = useCallback(
    (undoButton: HTMLButtonElement | null) => {
      const title =
        document.getElementById(START_TITLE_ID) ??
        document.getElementById(ORDER_TITLE_ID);
      (undone ? (title ?? undoButton) : (undoButton ?? title))?.focus();
    },
    [undone],
  );

  const { button, ...call } = useConfirmedAction<DraftId, UndoResult>({
    send: ({ year, startedAt }) => {
      const data = new FormData();
      data.set("year", String(year));
      data.set("startedAt", startedAt);
      // A call that never reaches the server is a failed undo too.
      return action(data).catch(() => ({ problem: "failed" as const }));
    },
    onAsk: () => setOutcome(null),
    onAnswer: ({ problem }, { year }) => setOutcome({ problem, year }),
    focusOutcome,
  });

  // A message about an order that has left the page does not come back.
  if (outcome?.problem && outcome.year !== shownYear) setOutcome(null);
  const problem = outcome?.year === shownYear ? outcome?.problem : null;
  return { ...call, problem: problem ?? null, undoButton: button };
}
