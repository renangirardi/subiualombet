import { useEffect, useRef, useState, useTransition } from "react";
import type { StartResult } from "@/lib/draft/draftState";
import { ORDER_TITLE_ID, START_TITLE_ID } from "./titleIds";

type Action = (formData: FormData) => Promise<StartResult>;

/** The start button, or else the order or the section that replaced it. */
function focusOutcome(startButton: HTMLButtonElement | null) {
  const title =
    document.getElementById(ORDER_TITLE_ID) ??
    document.getElementById(START_TITLE_ID);
  (startButton ?? title)?.focus();
}

/**
 * The confirmation and the call behind it. `confirming` is the year in the open
 * confirmation, or null. Closing it moves focus to the start button, or to the
 * order or the section that replaced it. The confirmation may be closed with
 * the start still on its way: `pending` then stays true and nothing else starts,
 * and the answer moves focus again if what held it has gone.
 */
export function useDraftStart(action: Action) {
  const [confirming, setConfirming] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();
  const startButton = useRef<HTMLButtonElement>(null);
  const wasConfirming = useRef(false);
  const closedWhilePending = useRef(false);

  useEffect(() => {
    if (confirming !== null) {
      wasConfirming.current = true;
    } else if (wasConfirming.current) {
      wasConfirming.current = false;
      closedWhilePending.current = pending;
      focusOutcome(startButton.current);
    } else if (closedWhilePending.current && !pending) {
      closedWhilePending.current = false;
      // Only if it was lost: the friend may have moved somewhere else.
      const lost = document.activeElement === document.body;
      if (lost) focusOutcome(startButton.current);
    }
  }, [confirming, pending]);

  function ask(year: number) {
    if (pending) return;
    setFailed(false);
    setConfirming(year);
  }

  function confirm(year: number) {
    const data = new FormData();
    data.set("year", String(year));
    startTransition(async () => {
      // A call that never reaches the server is a failed start too.
      const answer = await action(data).catch(() => ({ failed: true }));
      // Marked again, so that it lands with the page the action sent.
      startTransition(() => {
        setFailed(answer.failed);
        setConfirming(null);
      });
    });
  }

  const back = () => setConfirming(null);
  return { confirming, failed, pending, startButton, ask, confirm, back };
}
