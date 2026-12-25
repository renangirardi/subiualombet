"use client";

import { Icon } from "@/components/art/Icon";
import { messages } from "@/lib/messages/messages";
import { ConfirmDialog, type ConfirmState } from "./ConfirmDialog";

type Props = ConfirmState & { year: number };

/** The question before a draft is drawn. */
export function ConfirmDraft({ year, ...state }: Props) {
  const text = messages.draft;
  return (
    <ConfirmDialog
      {...state}
      question={text.confirmQuestion(year)}
      confirmLabel={text.confirm}
      icon={<Icon name="draw" />}
    >
      <p>{text.confirmWarning}</p>
    </ConfirmDialog>
  );
}
