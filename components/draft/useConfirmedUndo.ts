import { useCallback, useState } from "react";
import { useConfirmedAction } from "./useConfirmedAction";

type Options<Target, Problem, Notice> = {
  /** The call to the server. It never rejects. */
  send: (target: Target) => Promise<{ problem: Problem }>;
  /** What the last undo was answered, while its message stands. */
  answered: Notice | null;
  onAnswer: (target: Target, problem: Problem) => void;
  /** These two must not change between draws. */
  focusAnswered: (notice: Notice) => void;
  /** Back to the button that asked. */
  focusAsked: (target: Target) => void;
};

/** The undo of a record, confirmed first. */
export function useConfirmedUndo<Target, Problem, Notice>({
  send,
  answered,
  onAnswer,
  focusAnswered,
  focusAsked,
}: Options<Target, Problem, Notice>) {
  const [asked, setAsked] = useState<Target | null>(null);

  const focusOutcome = useCallback(() => {
    if (answered) focusAnswered(answered);
    else focusAsked(asked!);
  }, [answered, asked, focusAnswered, focusAsked]);

  const call = useConfirmedAction<Target, { problem: Problem }>({
    send,
    // The message is forgotten by who asks.
    onAsk: () => {},
    onAnswer: ({ problem }, target) => onAnswer(target, problem),
    focusOutcome,
  });

  function ask(target: Target) {
    setAsked(() => target);
    call.ask(target);
  }

  return { ...call, ask };
}
