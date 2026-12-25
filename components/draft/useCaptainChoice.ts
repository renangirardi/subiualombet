import { useCallback, useState } from "react";
import type { CaptainResult, OwnName } from "@/lib/draft/captain";
import { focusHeading } from "./focusHeading";
import { CAPTAIN_LINE_ID, captainButtonId } from "./titleIds";
import { useConfirmedAction } from "./useConfirmedAction";

type Action = (formData: FormData) => Promise<CaptainResult>;

/** The captain asked about: its draft, its turn and its name. */
export type CaptainTarget = OwnName & { year: number; startedAt: string };

type Outcome = CaptainResult & { startedAt: string };

function send({ year, startedAt, number }: CaptainTarget, action: Action) {
  const data = new FormData();
  data.set("year", String(year));
  data.set("startedAt", startedAt);
  data.set("number", String(number));
  // A call that never reaches the server is a failed choice too.
  return action(data).catch(() => ({ problem: "failed" as const }));
}

/**
 * The choice of a captain, confirmed first. `confirming` is the captain asked
 * about, and `problem` what to tell, or null. `startedAt` is that of the draft
 * shown, if any.
 */
export function useCaptainChoice(action: Action, startedAt: string | null) {
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  // The turn whose button opened the question: there are five.
  const [asked, setAsked] = useState<number | null>(null);

  const focusOutcome = useCallback(() => {
    const problem = outcome?.problem;
    if (problem === "undone") return focusHeading();
    const stays = !outcome || problem === "failed";
    const target = stays
      ? document.getElementById(captainButtonId(asked!))
      : null;
    const line = target ?? document.getElementById(CAPTAIN_LINE_ID);
    if (line) line.focus();
    else focusHeading();
  }, [outcome, asked]);

  const call = useConfirmedAction<CaptainTarget, CaptainResult>({
    send: (target) => send(target, action),
    onAsk: () => setOutcome(null),
    onAnswer: ({ problem }, { startedAt }) =>
      setOutcome({ problem, startedAt }),
    focusOutcome,
  });

  function choose(target: CaptainTarget) {
    if (call.pending) return;
    setAsked(target.number);
    call.ask(target);
  }

  // An undone draft is told of only once the year has a newer one.
  const untold =
    outcome?.problem === "undone" &&
    (startedAt === null || startedAt === outcome.startedAt);
  const answered = call.confirming === null && !untold;
  const problem = (answered && outcome?.problem) || null;

  return { ...call, choose, problem };
}
