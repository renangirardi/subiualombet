"use client";

import { Icon } from "@/components/art/Icon";
import { messages } from "@/lib/messages/messages";
import { ConfirmDialog, type ConfirmState } from "./ConfirmDialog";

type Props = ConfirmState & { year: number };

/** The question before a draft is undone. */
export function ConfirmUndo({ year, ...state }: Props) {
  const text = messages.draft;
  return (
    <ConfirmDialog
      {...state}
      question={text.undoQuestion(year)}
      confirmLabel={text.undoConfirm}
      icon={<Icon name="undo" />}
    >
      <p>{text.undoLoss}</p>
      <p>{text.undoOnlyMistake}</p>
    </ConfirmDialog>
  );
}
