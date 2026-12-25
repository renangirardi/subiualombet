"use client";

import {
  useEffect,
  useId,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { messages } from "@/lib/messages/messages";
import styles from "./draft.module.css";
import { useModal } from "./useModal";

/** How long an unanswered call keeps the friend in the confirmation. */
const STALLED_AFTER_MS = 10_000;

/** True once the call has been on its way for too long. */
function useStalled(pending: boolean) {
  const [stalled, setStalled] = useState(false);
  useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(() => setStalled(true), STALLED_AFTER_MS);
    return () => clearTimeout(timer);
  }, [pending]);
  return stalled;
}

export type ConfirmState = {
  /**
   * While the call is on its way, both buttons do nothing. If no answer comes,
   * the way back opens again; the call itself goes on.
   */
  pending: boolean;
  onConfirm: () => void;
  onBack: () => void;
};

type Props = ConfirmState & {
  question: string;
  /** What the question leaves unsaid: paragraphs, read out with it. */
  children: ReactNode;
  confirmLabel: string;
  icon: ReactNode;
};

type ButtonsProps = Props & {
  /** Closes the way back. */
  held: boolean;
  /** The button of the safe action, which takes the focus. */
  safe: RefObject<HTMLButtonElement | null>;
};

/** Confirm, or go back. */
function ConfirmButtons(props: ButtonsProps) {
  const { confirmLabel, icon, pending, held, onConfirm, onBack } = props;
  const { safe } = props;
  return (
    <div className={styles.actions}>
      <button
        type="button"
        className={styles.button}
        aria-disabled={pending}
        onClick={() => {
          if (!pending) onConfirm();
        }}
      >
        {icon}
        {confirmLabel}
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
        {messages.draft.back}
      </button>
    </div>
  );
}

/** A question before a change, in a native modal dialog. */
export function ConfirmDialog(props: Props) {
  const { question, children, pending, onBack } = props;
  const { dialog, safe } = useModal();
  const stalled = useStalled(pending);
  const held = pending && !stalled;
  const questionId = useId();
  const detailId = useId();

  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby={questionId}
      aria-describedby={detailId}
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
      <p id={questionId}>{question}</p>
      <div id={detailId}>{children}</div>
      <ConfirmButtons {...props} held={held} safe={safe} />
    </dialog>
  );
}
