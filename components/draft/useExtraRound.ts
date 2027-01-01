import { useState } from "react";
import type { CancellingResult, OpeningResult } from "@/lib/draft/roundOpening";
import { focusHeading } from "./focusHeading";
import { EXTRA_ROUND_TITLE_ID } from "./titleIds";
import { useConfirmedAction } from "./useConfirmedAction";

export type RoundActions = {
  open: (formData: FormData) => Promise<OpeningResult>;
  cancel: (formData: FormData) => Promise<CancellingResult>;
};

type Round = {
  year: number;
  startedAt: string;
  number: number;
  /** The month without points. */
  month: number;
};

/** The opening or the cancelling asked about. */
export type RoundTarget = Round &
  (
    | { action: "open" }
    | { action: "cancel"; openedAt: string; until: string | null }
  );

/** What was asked and what came of it, to be said on the page. */
export type RoundNotice = Round &
  (
    | ({ action: "open" } & OpeningResult)
    | ({ action: "cancel" } & CancellingResult)
  );

// For a page without these actions, which draws no control to call them.
const NO_ACTIONS: RoundActions = {
  open: async () => ({ problem: "failed" }),
  cancel: async () => ({ problem: "failed" }),
};

function send(target: RoundTarget, actions: RoundActions) {
  const data = new FormData();
  data.set("year", String(target.year));
  data.set("startedAt", target.startedAt);
  if (target.action === "open") data.set("month", String(target.month));
  else {
    data.set("number", String(target.number));
    data.set("openedAt", target.openedAt);
  }
  // A call that never reaches the server has failed too.
  return actions[target.action](data).catch(() => ({
    problem: "failed" as const,
  }));
}

/** To the button used, or where it was: the section's heading or the page's. */
function focusOutcome(button: HTMLButtonElement | null) {
  if (button?.isConnected) return button.focus();
  const heading = document.getElementById(EXTRA_ROUND_TITLE_ID);
  if (heading) heading.focus();
  else focusHeading();
}

/**
 * The opening and the cancelling of an extra round, confirmed first.
 * `confirming` is what is asked about, and `notice` what the last one got.
 */
export function useExtraRound(actions: RoundActions = NO_ACTIONS) {
  const [notice, setNotice] = useState<RoundNotice | null>(null);
  const call = useConfirmedAction<
    RoundTarget,
    OpeningResult | CancellingResult
  >({
    send: (target) => send(target, actions),
    onAsk: () => setNotice(null),
    onAnswer: ({ problem }, target) =>
      setNotice({ ...target, problem } as RoundNotice),
    focusOutcome,
  });
  return { ...call, notice };
}

export type ExtraRoundControls = ReturnType<typeof useExtraRound>;
