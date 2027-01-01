"use client";

import { Icon } from "@/components/art/Icon";
import { showDate } from "@/lib/draft/death";
import { extraRoundMessages as text } from "@/lib/messages/extraRoundMessages";
import { ConfirmDialog, type ConfirmState } from "./ConfirmDialog";
import type { RoundTarget } from "./useExtraRound";

type Props = ConfirmState & { target: RoundTarget };

/** The question before an extra round is opened or cancelled. */
export function ConfirmExtraRound({ target, ...state }: Props) {
  const { number, month } = target;
  if (target.action === "open") {
    return (
      <ConfirmDialog
        {...state}
        question={text.openQuestion(number)}
        confirmLabel={text.openConfirm}
        icon={<Icon name="add" />}
      >
        <p>{text.openCheck(month)}</p>
        <p>{text.openEffect}</p>
      </ConfirmDialog>
    );
  }
  const { until } = target;
  return (
    <ConfirmDialog
      {...state}
      question={text.cancelQuestion(number)}
      confirmLabel={text.cancelConfirm}
      icon={<Icon name="undo" />}
    >
      <p>{text.cancelEffect}</p>
      <p>
        {until === null
          ? text.cannotReopen(month)
          : text.canReopen(month, showDate(until))}
      </p>
    </ConfirmDialog>
  );
}
