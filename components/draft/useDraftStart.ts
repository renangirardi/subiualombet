import { useState } from "react";
import type { StartResult } from "@/lib/draft/draftState";
import { ORDER_TITLE_ID, START_TITLE_ID } from "./titleIds";
import { useConfirmedAction } from "./useConfirmedAction";

type Action = (formData: FormData) => Promise<StartResult>;

/** The start button, or else the order or the section that replaced it. */
function focusOutcome(startButton: HTMLButtonElement | null) {
  const title =
    document.getElementById(ORDER_TITLE_ID) ??
    document.getElementById(START_TITLE_ID);
  (startButton ?? title)?.focus();
}

/**
 * The start of a draft, confirmed first. `confirming` is the year asked about.
 * `offered` says whether any year can be started now.
 */
export function useDraftStart(action: Action, offered: boolean) {
  const [failed, setFailed] = useState(false);
  const { button, ...call } = useConfirmedAction<number, StartResult>({
    send: (year) => {
      const data = new FormData();
      data.set("year", String(year));
      // A call that never reaches the server is a failed start too.
      return action(data).catch(() => ({ failed: true }));
    },
    onAsk: () => setFailed(false),
    onAnswer: (answer) => setFailed(answer.failed),
    focusOutcome,
  });
  // A failure nobody can see any more must not return with a later start.
  if (failed && !offered) setFailed(false);
  return { ...call, failed, startButton: button };
}
