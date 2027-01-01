import { useCallback, useState } from "react";
import type { PickResult } from "@/lib/draft/draftState";
import type { ListedTurn, ShownTurn } from "@/lib/draft/listClosing";
import { focusTurnLine } from "./focusHeading";
import { useConfirmedAction } from "./useConfirmedAction";
import { useMessageLife } from "./useMessageLife";
import { usePickList } from "./usePickList";

type Action = (formData: FormData) => Promise<PickResult>;

/** The pick asked about: its turn, and the name as it will be saved. */
export type PickTarget = ListedTurn & { name: string };

export type PickProblem = NonNullable<PickResult["problem"]>;

function send({ year, startedAt, number, name }: PickTarget, action: Action) {
  const data = new FormData();
  data.set("year", String(year));
  data.set("startedAt", startedAt);
  data.set("number", String(number));
  data.set("name", name);
  // A call that never reaches the server is a failed pick too.
  return action(data).catch(() => ({ problem: "failed" as const }));
}

/** The answers that leave the friend to choose again, by the same button. */
const AT_THE_BUTTON = [
  "failed",
  "name_taken",
  "not_registered",
  "already_dead",
];

/** Names the draft and turn shown: a message goes when it changes. */
const turnShown = (shown: ShownTurn | undefined) =>
  shown &&
  (shown.startedAt === null ? "none" : `${shown.startedAt} ${shown.picked}`);

/**
 * A pick: chosen from the list, then confirmed. `listed` is the turn the open
 * list is for, `confirming` the pick asked about, and `problem` what to tell,
 * or null. `shown` is given where the page changes by itself.
 */
export function useDraftPick(action: Action, shown?: ShownTurn) {
  const [answer, setAnswer] = useState<PickResult | null>(null);

  // Before any answer, the button that opened the list.
  const focusOutcome = useCallback(
    (button: HTMLButtonElement | null) => {
      const problem = answer?.problem;
      // A button that left the page gives way to the turn line.
      const stays = !answer || (problem && AT_THE_BUTTON.includes(problem));
      if (stays && button?.isConnected) button.focus();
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

  const list = usePickList({
    shown,
    button: call.button,
    tell: (problem) => setAnswer(problem ? { problem } : null),
  });

  function openList(turn: ListedTurn) {
    if (call.pending) return;
    setAnswer(null);
    list.open(turn);
  }

  /** Closes the list and asks about this name, with no moment in between. */
  function choose(turn: ListedTurn, name: string) {
    list.close();
    call.ask({ ...turn, name });
  }

  const problem = answer?.problem ?? null;
  useMessageLife(problem !== null, turnShown(shown), () => setAnswer(null));

  return {
    ...call,
    listed: list.listed,
    openList,
    closeList: list.back,
    choose,
    problem,
  };
}
