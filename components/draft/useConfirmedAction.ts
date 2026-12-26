import { useEffect, useRef, useState, useTransition } from "react";

type Options<Target, Answer> = {
  /** The call to the server. It never rejects. */
  send: (target: Target) => Promise<Answer>;
  /** Forgets the last answer, as the confirmation opens. */
  onAsk: () => void;
  onAnswer: (answer: Answer, target: Target) => void;
  /** Moves focus to the result, given the button that opened the question. */
  focusOutcome: (button: HTMLButtonElement | null) => void;
};

/**
 * A confirmation and the call behind it. `confirming` is what the open
 * confirmation asks about, or null. Closing it moves focus to the outcome. The
 * confirmation may be closed with the call still on its way: `pending` then
 * stays true and nothing else is sent, and the answer moves focus again if what
 * held it has gone.
 */
export function useConfirmedAction<Target, Answer>({
  send,
  onAsk,
  onAnswer,
  focusOutcome,
}: Options<Target, Answer>) {
  const [confirming, setConfirming] = useState<Target | null>(null);
  const [pending, startTransition] = useTransition();
  const button = useRef<HTMLButtonElement>(null);
  const wasConfirming = useRef(false);
  const closedWhilePending = useRef(false);

  useEffect(() => {
    if (confirming !== null) {
      wasConfirming.current = true;
    } else if (wasConfirming.current) {
      wasConfirming.current = false;
      closedWhilePending.current = pending;
      focusOutcome(button.current);
    } else if (closedWhilePending.current && !pending) {
      closedWhilePending.current = false;
      // Only if it was lost: the friend may have moved somewhere else.
      const lost = document.activeElement === document.body;
      if (lost) focusOutcome(button.current);
    }
  }, [confirming, pending, focusOutcome]);

  /** `from`: the button pressed, when `button` is not the ref of one. */
  function ask(target: Target, from?: HTMLButtonElement) {
    if (pending) return;
    if (from) button.current = from;
    onAsk();
    setConfirming(() => target);
  }

  function confirm(target: Target) {
    startTransition(async () => {
      const answer = await send(target);
      // Marked again, so that it lands with the page the action sent.
      startTransition(() => {
        onAnswer(answer, target);
        setConfirming(null);
      });
    });
  }

  const back = () => setConfirming(null);
  return { confirming, pending, button, ask, confirm, back };
}
