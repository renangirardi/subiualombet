"use client";

import { Icon } from "@/components/art/Icon";
import { showDate } from "@/lib/draft/death";
import { messages } from "@/lib/messages/messages";
import styles from "./captain.module.css";
import { ConfirmDialog, type ConfirmState } from "./ConfirmDialog";

type Props = ConfirmState & { name: string; date: string };

/** The question before a death's record is erased for the four. */
export function ConfirmDeathUndo({ name, date, ...state }: Props) {
  const text = messages.death;
  return (
    <ConfirmDialog
      {...state}
      question={text.undoQuestion}
      confirmLabel={text.undoConfirm}
      icon={<Icon name="undo" />}
    >
      <p className={styles.chosen}>{name}</p>
      <p>{text.mark(showDate(date))}</p>
      <p>{text.undoLoss}</p>
    </ConfirmDialog>
  );
}
