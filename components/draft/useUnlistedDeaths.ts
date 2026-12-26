import { useState } from "react";
import type { UnlistedResult } from "@/lib/draft/unlistedDeath";
import { UNLISTED_RECORD_ID, UNLISTED_SAVE_ID } from "./titleIds";
import {
  findUnlistedUndo,
  focusUnlistedOutcome,
  sendUnlisted,
  type UnlistedNotice,
  type UnlistedTarget,
} from "./unlistedCalls";
import { useConfirmedUndo } from "./useConfirmedUndo";
import { useDeaths, type DeathActions } from "./useDeaths";
import { useRecordDialog } from "./useRecordDialog";

type Action = (formData: FormData) => Promise<UnlistedResult>;

export type UnlistedActions = { record: Action; remove: Action };

/** The name field, which takes the focus when the name is on a list. */
export const UNLISTED_NAME_ID = "unlisted-name";

export type RecordProblem = "on_list" | "failed";

// For a page without these actions, which draws no control to call them.
const NO_ACTION: Action = async () => ({ problem: "failed" });

const STAYS = { on_list: UNLISTED_NAME_ID, failed: UNLISTED_SAVE_ID };

const focusAsked = ({ name }: UnlistedTarget) =>
  findUnlistedUndo(name)?.focus();

function useUnlistedRecord(
  action: Action,
  onAnswer: (notice: UnlistedNotice) => void,
) {
  const toNotice = (
    target: UnlistedTarget,
    problem: UnlistedResult["problem"],
  ): UnlistedNotice => ({ ...target, action: "record", problem });

  return useRecordDialog<
    UnlistedTarget,
    NonNullable<UnlistedResult["problem"]>
  >({
    send: (target) => sendUnlisted(target, action),
    keptFocus: (problem) =>
      problem === "on_list" || problem === "failed" ? STAYS[problem] : null,
    openerId: UNLISTED_RECORD_ID,
    onAnswer: (target, problem) => onAnswer(toNotice(target, problem)),
    focusOutcome: (target, problem) =>
      focusUnlistedOutcome(toNotice(target, problem)),
  });
}

function useUnlistedUndo(
  action: Action,
  notice: UnlistedNotice | null,
  onAnswer: (notice: UnlistedNotice) => void,
) {
  return useConfirmedUndo<
    UnlistedTarget,
    UnlistedResult["problem"],
    UnlistedNotice
  >({
    send: (target) => sendUnlisted(target, action),
    answered: notice?.action === "undo" ? notice : null,
    onAnswer: (target, problem) =>
      onAnswer({ ...target, action: "undo", problem }),
    focusAnswered: focusUnlistedOutcome,
    focusAsked,
  });
}

/**
 * The recording and the undoing of the deaths of people in no list, and the
 * message left by the last one. Who opens or sends one checks first that nothing
 * else is on its way.
 */
function useUnlistedDeaths(actions: UnlistedActions | undefined) {
  const [notice, setNotice] = useState<UnlistedNotice | null>(null);
  const record = useUnlistedRecord(actions?.record ?? NO_ACTION, setNotice);
  const undo = useUnlistedUndo(actions?.remove ?? NO_ACTION, notice, setNotice);

  function openRecord() {
    setNotice(null);
    record.show();
  }

  function askUndo(target: UnlistedTarget) {
    setNotice(null);
    undo.ask(target);
  }

  const pending = record.pending || undo.pending;
  return { notice, pending, record, undo, openRecord, askUndo };
}

export type UnlistedControls = ReturnType<typeof useUnlistedDeaths>;

/**
 * Both kinds of death, with one state of what is on its way: theirs and the
 * captain's choice (`choosing`).
 */
export function useRecords(
  deathActions: DeathActions | undefined,
  unlistedActions: UnlistedActions | undefined,
  choosing: boolean,
) {
  const unlisted = useUnlistedDeaths(unlistedActions);
  const deaths = useDeaths(deathActions, choosing || unlisted.pending);
  return { deaths, unlisted };
}
