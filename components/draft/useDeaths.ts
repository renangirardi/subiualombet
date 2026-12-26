import { useState } from "react";
import type { Death, DeathResult } from "@/lib/draft/death";
import type { DraftId } from "@/lib/draft/draftState";
import { focusDeathOutcome, sendDeath, type DeathNotice } from "./deathCalls";
import { deathUndoId } from "./titleIds";
import { useConfirmedUndo } from "./useConfirmedUndo";
import { useDeathRecord } from "./useDeathRecord";

type Action = (formData: FormData) => Promise<DeathResult>;

export type DeathActions = {
  record: Action;
  remove: Action;
  /** Whether the draft's year has a valid date yet. */
  open: boolean;
};

/** The record asked to be undone, with the name on screen. */
export type UndoTarget = DraftId & Death & { name: string };

// For a page without these actions, which draws no control to call them.
const NO_ACTION: Action = async () => ({ problem: "failed" });

const focusAsked = ({ number }: UndoTarget) =>
  document.getElementById(deathUndoId(number))?.focus();

/** The undo of a death, confirmed first. */
function useDeathUndo(
  action: Action,
  notice: DeathNotice | null,
  onAnswer: (notice: DeathNotice) => void,
) {
  return useConfirmedUndo<UndoTarget, DeathResult["problem"], DeathNotice>({
    send: (target) => sendDeath(target, action),
    answered: notice?.action === "undo" ? notice : null,
    onAnswer: ({ year, startedAt, number, date }, problem) => {
      const sent = { year, startedAt, number, date };
      onAnswer({ ...sent, action: "undo", problem });
    },
    focusAnswered: focusDeathOutcome,
    focusAsked,
  });
}

/**
 * The recording and the undoing of deaths, and the message left by the last one.
 * `pending` also covers the captain's choice (`choosing`): the browser sends one
 * request at a time, so while any is on its way nothing else is opened or sent.
 */
export function useDeaths(actions: DeathActions | undefined, choosing = false) {
  const [notice, setNotice] = useState<DeathNotice | null>(null);
  const record = useDeathRecord(actions?.record ?? NO_ACTION, setNotice);
  const undo = useDeathUndo(actions?.remove ?? NO_ACTION, notice, setNotice);
  const pending = choosing || record.pending || undo.pending;

  function openRecord() {
    if (pending) return;
    setNotice(null);
    record.show();
  }

  function askUndo(target: UndoTarget) {
    if (pending) return;
    setNotice(null);
    undo.ask(target);
  }

  return { notice, pending, record, undo, openRecord, askUndo };
}

export type DeathControls = ReturnType<typeof useDeaths>;
