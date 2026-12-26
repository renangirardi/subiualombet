import { useCallback, useState } from "react";
import type { Death, DeathResult } from "@/lib/draft/death";
import type { DraftId } from "@/lib/draft/draftState";
import { focusDeathOutcome, sendDeath, type DeathNotice } from "./deathCalls";
import { deathUndoId } from "./titleIds";
import { useConfirmedAction } from "./useConfirmedAction";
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

/** The undo of a death, confirmed first. */
function useDeathUndo(
  action: Action,
  notice: DeathNotice | null,
  onAnswer: (notice: DeathNotice) => void,
) {
  const [asked, setAsked] = useState<number | null>(null);

  const focusOutcome = useCallback(() => {
    if (notice?.action === "undo") focusDeathOutcome(notice);
    else document.getElementById(deathUndoId(asked!))?.focus();
  }, [notice, asked]);

  const call = useConfirmedAction<UndoTarget, DeathResult>({
    send: (target) => sendDeath(target, action),
    // The message is forgotten by who asks.
    onAsk: () => {},
    onAnswer: ({ problem }, { year, startedAt, number, date }) => {
      const sent = { year, startedAt, number, date };
      onAnswer({ ...sent, action: "undo", problem });
    },
    focusOutcome,
  });

  function ask(target: UndoTarget) {
    setAsked(target.number);
    call.ask(target);
  }

  return { ...call, ask };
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
