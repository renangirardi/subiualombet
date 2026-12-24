import { useEffect, useRef, useState, useTransition } from "react";
import type { StartResult } from "@/lib/draft/draftState";
import { ORDER_TITLE_ID, START_TITLE_ID } from "./titleIds";

type Action = (formData: FormData) => Promise<StartResult>;

/**
 * The confirmation and the call behind it. `confirming` is the year in the open
 * confirmation, or null. Closing it moves focus to the start button, or to the
 * order or the section that replaced it.
 */
export function useDraftStart(action: Action) {
  const [confirming, setConfirming] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();
  const startButton = useRef<HTMLButtonElement>(null);
  const wasConfirming = useRef(false);

  useEffect(() => {
    if (confirming !== null) {
      wasConfirming.current = true;
    } else if (wasConfirming.current) {
      wasConfirming.current = false;
      const title =
        document.getElementById(ORDER_TITLE_ID) ??
        document.getElementById(START_TITLE_ID);
      (startButton.current ?? title)?.focus();
    }
  }, [confirming]);

  function ask(year: number) {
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
