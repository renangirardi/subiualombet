import type { ReactNode, RefObject } from "react";
import { messages } from "@/lib/messages/messages";
import styles from "./draft.module.css";

type Props = {
  confirmLabel: string;
  icon: ReactNode;
  /** While true, confirming does nothing. */
  pending: boolean;
  /** Closes the way back. */
  held: boolean;
  /** The button of the safe action, which takes the focus. */
  safe: RefObject<HTMLButtonElement | null>;
  onConfirm: () => void;
  onBack: () => void;
};

/** Confirm, or go back. */
export function ConfirmButtons(props: Props) {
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
