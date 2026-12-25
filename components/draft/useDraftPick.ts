import { useCallback, useState } from "react";
import type { PickResult } from "@/lib/draft/draftState";
import { cleanPickName } from "@/lib/draft/pickName";
import { PICK_FIELD_ID, TURN_LINE_ID } from "./titleIds";
import styles from "./pick.module.css";
import { useConfirmedAction } from "./useConfirmedAction";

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

/** A page without a draft has only its level 1 heading to move to. */
function focusHeading() {
  const heading = document.querySelector("h1");
  if (!heading) return;
  heading.tabIndex = -1;
  heading.classList.add(styles.heading);
  heading.focus();
}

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
 * what to tell, or null.
 */
export function useDraftPick(action: Action) {
  const [answer, setAnswer] = useState<PickResult | null>(null);
  const [invalid, setInvalid] = useState<PickProblem | null>(null);

  // Before any answer, the button that opened the question.
  const focusOutcome = useCallback(
    (button: HTMLButtonElement | null) => {
      const problem = answer?.problem;
      if (!answer || problem === "failed") return button?.focus();
      if (problem === "name_taken") {
        return document.getElementById(PICK_FIELD_ID)?.focus();
      }
      const turnLine = document.getElementById(TURN_LINE_ID);
      if (turnLine) turnLine.focus();
      else focusHeading();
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

  return { ...call, choose, problem: invalid ?? answer?.problem ?? null };
}
