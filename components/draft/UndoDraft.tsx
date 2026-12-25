"use client";

import { Icon } from "@/components/art/Icon";
import type { DraftId, UndoResult } from "@/lib/draft/draftState";
import { messages } from "@/lib/messages/messages";
import { ConfirmUndo } from "./ConfirmUndo";
import styles from "./draft.module.css";
import { useDraftUndo } from "./useDraftUndo";
import { useReportDialog } from "./useReportDialog";

type Props = {
  /** The draft whose order is on screen, or null. */
  draft: DraftId | null;
  /** A draft with a pick has no undo button. */
  hasPicks?: boolean;
  action: (formData: FormData) => Promise<UndoResult>;
};

/** The undo of the draft on screen: the button and the confirmation. */
export function UndoDraft({ draft, hasPicks = false, action }: Props) {
  const { confirming, pending, problem, undoButton, ask, confirm, back } =
    useDraftUndo(action, draft, hasPicks);
  useReportDialog(confirming !== null);
  const text = messages.draft;
  const told = confirming === null ? problem : null;
  const messageOf = {
    replaced: text.replaced,
    picked: text.undoPicked,
    failed: text.undoFailed,
  };

  return (
    <>
      {draft && (told || !hasPicks) && (
        <div className={styles.part}>
          {told && (
            <p role="alert" className={styles.message}>
              {messageOf[told]}
            </p>
          )}
          {!hasPicks && (
            <button
              // Another draft gets another button: focus never slides onto it.
              key={draft.startedAt}
              ref={undoButton}
              type="button"
              className={styles.secondary}
              // Not `disabled`: a closing confirmation returns focus here.
              aria-disabled={pending}
              onClick={() => ask(draft)}
            >
              <Icon name="undo" />
              {text.undo(draft.year)}
            </button>
          )}
        </div>
      )}
      {confirming !== null && (
        <ConfirmUndo
          year={confirming.year}
          pending={pending}
          onConfirm={() => confirm(confirming)}
          onBack={back}
        />
      )}
    </>
  );
}
