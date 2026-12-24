"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/art/Icon";
import { messages } from "@/lib/messages/messages";
import styles from "./draft.module.css";
import { useModal } from "./useModal";

/** How long an unanswered start keeps the friend in the confirmation. */
const STALLED_AFTER_MS = 10_000;

/** True once the start has been on its way for too long. */
function useStalled(pending: boolean) {
  const [stalled, setStalled] = useState(false);
  useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(() => setStalled(true), STALLED_AFTER_MS);
    return () => clearTimeout(timer);
  }, [pending]);
  return stalled;
}

type Props = {
  year: number;
  /**
   * While the start is on its way, both buttons do nothing. If no answer comes,
   * the way back opens again; the start itself goes on.
   */
  pending: boolean;
  onConfirm: () => void;
  onBack: () => void;
};

/** The question before a draft is drawn, in a native modal dialog. */
export function ConfirmDraft({ year, pending, onConfirm, onBack }: Props) {
  const { dialog, safe } = useModal();
  const stalled = useStalled(pending);
  const held = pending && !stalled;
  const text = messages.draft;

  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby="draft-question"
      aria-describedby="draft-warning"
      // Escape.
      onCancel={(event) => {
        event.preventDefault();
        if (!held) onBack();
      }}
      // A browser may close it anyway; `open` tells that from a re-run effect.
      onClose={() => {
        if (!dialog.current?.open) onBack();
      }}
    >
      <p id="draft-question">{text.confirmQuestion(year)}</p>
      <p id="draft-warning">{text.confirmWarning}</p>
      <div className={styles.actions}>
        <button
          type="button"
          className={styles.button}
          aria-disabled={pending}
          onClick={() => {
            if (!pending) onConfirm();
          }}
        >
          <Icon name="draw" />
          {text.confirm}
        </button>
        <button
          ref={safe}
          type="button"
          className={styles.secondary}
          aria-disabled={held}
          onClick={() => {
            if (!held) onBack();
          }}
        >
          {text.back}
        </button>
      </div>
    </dialog>
  );
}
