"use client";

import { Icon } from "@/components/art/Icon";
import type { DraftId, UndoResult } from "@/lib/draft/draftState";
import { messages } from "@/lib/messages/messages";
import { ConfirmUndo } from "./ConfirmUndo";
import styles from "./draft.module.css";
import { useDraftUndo } from "./useDraftUndo";

type Props = {
  /** The draft whose order is on screen, or null. */
  draft: DraftId | null;
  action: (formData: FormData) => Promise<UndoResult>;
};

/** The undo of the draft on screen: the button and the confirmation. */
export function UndoDraft({ draft, action }: Props) {
  const { confirming, pending, problem, undoButton, ask, confirm, back } =
    useDraftUndo(action, draft?.year);
  const text = messages.draft;

  return (
    <>
      {draft && (
        <div className={styles.part}>
          {problem && confirming === null && (
            <p role="alert" className={styles.message}>
              {problem === "replaced" ? text.replaced : text.undoFailed}
            </p>
          )}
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
