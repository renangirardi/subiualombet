"use client";

import { Icon } from "@/components/art/Icon";
import { messages } from "@/lib/messages/messages";
import { ConfirmDialog, type ConfirmState } from "./ConfirmDialog";
import styles from "./pick.module.css";

type Props = ConfirmState & { name: string };

/** The question before a pick is saved, with the name as it will be. */
export function ConfirmPick({ name, ...state }: Props) {
  const text = messages.pick;
  return (
    <ConfirmDialog
      {...state}
      question={text.confirmQuestion}
      confirmLabel={text.confirm}
      icon={<Icon name="pick" />}
    >
      <p className={styles.chosen}>{name}</p>
      <p>{text.confirmHint}</p>
    </ConfirmDialog>
  );
}
