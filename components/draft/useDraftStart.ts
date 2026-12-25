import { useCallback, useState } from "react";
import type { StartResult } from "@/lib/draft/draftState";
import { createWayBack } from "./createWayBack";
import { focusHomeHeading } from "./focusHeading";
import { useConfirmedAction } from "./useConfirmedAction";
import { useMessageLife } from "./useMessageLife";

type Action = (formData: FormData) => Promise<StartResult>;

/**
 * The start of a draft, confirmed first. `confirming` is the year asked about.
 * `offered` says whether any year can be started now, and `shown` names the
 * draft and the years on screen.
 */
export function useDraftStart(action: Action, offered: boolean, shown: string) {
  const [failed, setFailed] = useState(false);
  const [way] = useState(createWayBack);
  // The start button, or else the order or the section that replaced it.
  const focusOutcome = useCallback(
    (startButton: HTMLButtonElement | null) => {
      if (way.take()) return;
      if (startButton) startButton.focus();
      else focusHomeHeading();
    },
    [way],
  );
  const { button, ask, back, ...call } = useConfirmedAction<
    number,
    StartResult
  >({
    send: (year) => {
      const data = new FormData();
      data.set("year", String(year));
      // A call that never reaches the server is a failed start too.
      return action(data).catch(() => ({ failed: true }));
    },
    onAsk: () => setFailed(false),
    onAnswer: (answer) => {
      way.forget();
      setFailed(answer.failed);
    },
    focusOutcome,
  });
  // A failure nobody can see any more must not return with a later start.
  if (failed && !offered) setFailed(false);
  useMessageLife(failed, shown, () => setFailed(false));
  return {
    ...call,
    failed,
    startButton: button,
    ask: (year: number) => {
      way.from(button.current);
      ask(year);
    },
    back: () => {
      way.goBack();
      back();
    },
  };
}
