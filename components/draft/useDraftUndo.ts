import { useCallback, useState } from "react";
import type { DraftId, UndoResult } from "@/lib/draft/draftState";
import { createWayBack } from "./createWayBack";
import { focusHomeHeading } from "./focusHeading";
import { ORDER_TITLE_ID, START_TITLE_ID } from "./titleIds";
import { useConfirmedAction } from "./useConfirmedAction";
import { useMessageLife } from "./useMessageLife";

type Action = (formData: FormData) => Promise<UndoResult>;

type Outcome = UndoResult & { year: number };

/** After an answer: the start's heading, the order's or the undo button. */
function useFocusOutcome(
  way: ReturnType<typeof createWayBack>,
  outcome: Outcome | null,
  offPage: boolean,
) {
  const undone = outcome !== null && outcome.problem === null;
  const picked = outcome?.problem === "picked";

  // After an undo, the start's heading; after a refusal off the page or because
  // of a pick, the shown order's, never its undo button; otherwise the undo
  // button. Each has a stand-in for when it is not on the page.
  return useCallback(
    (undoButton: HTMLButtonElement | null) => {
      if (way.take()) return;
      const start = document.getElementById(START_TITLE_ID);
      const order = document.getElementById(ORDER_TITLE_ID);
      const target = undone
        ? (start ?? order ?? undoButton)
        : offPage || picked
          ? (order ?? start)
          : (undoButton ?? start ?? order);
      if (target) target.focus();
      else focusHomeHeading();
    },
    [way, undone, offPage, picked],
  );
}

/**
 * The undo of a draft, confirmed first. `confirming` is the draft asked about,
 * even if the page shows another by now; `shown` is the draft of the order on
 * screen. `problem` is what to tell about that order, or null.
 */
export function useDraftUndo(
  action: Action,
  shown: DraftId | null,
  hasPicks: boolean,
) {
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  // Set when a refused undo's order is no longer the one shown.
  const [offPage, setOffPage] = useState(false);
  const [way] = useState(createWayBack);
  const focusOutcome = useFocusOutcome(way, outcome, offPage);

  const { button, ask, back, ...call } = useConfirmedAction<
    DraftId,
    UndoResult
  >({
    send: ({ year, startedAt }) => {
      const data = new FormData();
      data.set("year", String(year));
      data.set("startedAt", startedAt);
      // A call that never reaches the server is a failed undo too.
      return action(data).catch(() => ({ problem: "failed" as const }));
    },
    onAsk: () => {
      setOutcome(null);
      setOffPage(false);
    },
    onAnswer: ({ problem }, { year }) => {
      way.forget();
      setOutcome({ problem, year });
    },
    focusOutcome,
  });

  // A message about an order that has left the page does not come back.
  if (outcome?.problem && outcome.year !== shown?.year) {
    setOutcome(null);
    setOffPage(true);
  }
  const problem = outcome?.problem ?? null;
  const draftShown = `${shown?.startedAt} ${hasPicks}`;
  useMessageLife(problem !== null, draftShown, () => setOutcome(null));
  return {
    ...call,
    problem,
    undoButton: button,
    ask: (draft: DraftId) => {
      way.from(button.current);
      ask(draft);
    },
    back: () => {
      way.goBack();
      back();
    },
  };
}
