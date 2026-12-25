"use client";

import { Icon } from "@/components/art/Icon";
import { messages } from "@/lib/messages/messages";
import styles from "./captain.module.css";
import { ConfirmDialog, type ConfirmState } from "./ConfirmDialog";

type Props = ConfirmState & { name: string };

/** The question before a captain is saved, which no one can take back. */
export function ConfirmCaptain({ name, ...state }: Props) {
  const text = messages.captain;
  return (
    <ConfirmDialog
      {...state}
      question={text.confirmQuestion}
      confirmLabel={text.confirm}
      icon={<Icon name="captain" />}
    >
      <p className={styles.chosen}>{name}</p>
      <p>{text.confirmWarning}</p>
    </ConfirmDialog>
  );
}
