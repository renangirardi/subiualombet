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
  /** The button of the safe action, when it takes the focus. */
  safe?: RefObject<HTMLButtonElement | null>;
  confirmId?: string;
  backId?: string;
  /** Without it, confirming submits the form around the buttons. */
  onConfirm?: () => void;
  onBack: () => void;
};

/** Confirm, or go back. */
export function ConfirmButtons(props: Props) {
  const { confirmLabel, icon, pending, held, onConfirm, onBack } = props;
  const { safe, confirmId, backId } = props;
  return (
    <div className={styles.actions}>
      <button
        id={confirmId}
        type={onConfirm ? "button" : "submit"}
        className={styles.button}
        aria-disabled={pending}
        onClick={() => {
          if (!pending) onConfirm?.();
        }}
      >
        {icon}
        {confirmLabel}
      </button>
      <button
        ref={safe}
        id={backId}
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
