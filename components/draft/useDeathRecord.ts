import type { Death, DeathResult } from "@/lib/draft/death";
import type { DraftId } from "@/lib/draft/draftState";
import { focusDeathOutcome, sendDeath, type DeathNotice } from "./deathCalls";
import { DEATH_RECORD_ID, DEATH_SAVE_ID } from "./titleIds";
import { useRecordDialog } from "./useRecordDialog";

type Action = (formData: FormData) => Promise<DeathResult>;

const toNotice = (
  target: DraftId & Death,
  problem: DeathResult["problem"],
): DeathNotice => ({ ...target, action: "record", problem });

/**
 * The dialog that records a death. It stays open when the recording fails. It
 * may be closed with the call still on its way: `pending` then stays true.
 */
export function useDeathRecord(
  action: Action,
  onAnswer: (notice: DeathNotice) => void,
) {
  const { kept, ...dialog } = useRecordDialog<
    DraftId & Death,
    NonNullable<DeathResult["problem"]>
  >({
    send: (target) => sendDeath(target, action),
    keptFocus: (problem) => (problem === "failed" ? DEATH_SAVE_ID : null),
    openerId: DEATH_RECORD_ID,
    onAnswer: (target, problem) => onAnswer(toNotice(target, problem)),
    focusOutcome: (target, problem) =>
      focusDeathOutcome(toNotice(target, problem)),
  });
  return { ...dialog, failed: kept !== null };
}
