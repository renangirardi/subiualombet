"use client";

import { useId, type ReactNode, type RefObject } from "react";
import { messages } from "@/lib/messages/messages";
import { useStalled } from "./ConfirmDialog";
import styles from "./draft.module.css";
import { useModal } from "./useModal";

/** The modal of a dialog that records a death, with focus on its first field. */
export function useDeathDialog<First extends HTMLElement>(pending: boolean) {
  const { dialog, safe } = useModal<First>();
  const stalled = useStalled(pending);
  // While true, the way back is closed.
  return { dialog, first: safe, held: pending && !stalled };
}

type Props = {
  dialog: RefObject<HTMLDialogElement | null>;
  title: string;
  held: boolean;
  onBack: () => void;
  /** The form. */
  children: ReactNode;
};

/** The title and the reminder of such a dialog, around its form. */
export function DeathDialog(props: Props) {
  const { dialog, title, held, onBack, children } = props;
  const titleId = useId();
  const detailId = useId();
  const text = messages.death;

  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby={titleId}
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
      <p id={titleId}>{title}</p>
      <div id={detailId}>
        <p>{text.check}</p>
        <p>{text.forAll}</p>
      </div>
      {children}
    </dialog>
  );
}
