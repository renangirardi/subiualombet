import { useCallback, useState } from "react";
import type { PickResult } from "@/lib/draft/draftState";
import { cleanPickName } from "@/lib/draft/pickName";
import { focusTurnLine } from "./focusHeading";
import { PICK_FIELD_ID } from "./titleIds";
import { useConfirmedAction } from "./useConfirmedAction";
import { useMessageLife } from "./useMessageLife";

type Action = (formData: FormData) => Promise<PickResult>;

/** The pick asked about: its turn, and the name as it will be saved. */
export type PickTarget = {
  year: number;
  startedAt: string;
  number: number;
  name: string;
};

export type PickProblem =
  NonNullable<PickResult["problem"]> | "no_letter" | "too_long";

function send({ year, startedAt, number, name }: PickTarget, action: Action) {
  const data = new FormData();
  data.set("year", String(year));
  data.set("startedAt", startedAt);
  data.set("number", String(number));
  data.set("name", name);
  // A call that never reaches the server is a failed pick too.
  return action(data).catch(() => ({ problem: "failed" as const }));
}

/**
 * A pick, confirmed first. `confirming` is the pick asked about, and `problem`
 * what to tell, or null. Where the page changes by itself, `turn` names the
 * draft and turn shown: a message goes when it changes.
 */
export function useDraftPick(action: Action, turn?: string) {
  const [answer, setAnswer] = useState<PickResult | null>(null);
  const [invalid, setInvalid] = useState<PickProblem | null>(null);

  // Before any answer, the button that opened the question.
  const focusOutcome = useCallback(
    (button: HTMLButtonElement | null) => {
      const problem = answer?.problem;
      // A button or field that left the page gives way to the turn line.
      const target =
        !answer || problem === "failed"
          ? button
          : problem === "name_taken"
            ? document.getElementById(PICK_FIELD_ID)
            : null;
      if (target) target.focus();
      else focusTurnLine();
    },
    [answer],
  );

  const call = useConfirmedAction<PickTarget, PickResult>({
    send: (target) => send(target, action),
    onAsk: () => setAnswer(null),
    onAnswer: setAnswer,
    focusOutcome,
  });

  /** Opens the confirmation for the typed text, or says what is wrong. */
  function choose(turn: Omit<PickTarget, "name">, typed: string) {
    if (call.pending) return;
    const cleaned = cleanPickName(typed);
    setInvalid(cleaned.problem);
    if (cleaned.problem !== null) setAnswer(null);
    else call.ask({ ...turn, name: cleaned.name });
  }

  const problem = invalid ?? answer?.problem ?? null;
  useMessageLife(problem !== null, turn, () => {
    setAnswer(null);
    setInvalid(null);
  });

  return { ...call, choose, problem };
}
