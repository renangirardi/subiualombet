"use client";

import { messages } from "@/lib/messages/messages";
import type { DeathNotice } from "./deathCalls";
import { deathUndoId } from "./titleIds";
import { UndoButton } from "./UndoButton";

type Props = {
  number: number;
  name: string;
  pending: boolean;
  notice: DeathNotice | null;
  onUndo: () => void;
};

/** What went wrong with the undo of this record, if that is what was said. */
function problemOf(notice: DeathNotice | null, number: number) {
  if (notice?.action !== "undo" || notice.number !== number) return null;
  const { problems } = messages.death;
  if (notice.problem === "changed") return problems.changed;
  return notice.problem === "failed" ? problems.undoFailed : null;
}

/** "Desfazer" beside a death's mark, and its message right below. */
export function DeathUndo(props: Props) {
  const { number, name, pending, notice, onUndo } = props;
  return (
    <UndoButton
      id={deathUndoId(number)}
      name={name}
      pending={pending}
      problem={problemOf(notice, number)}
      onUndo={onUndo}
    />
  );
}
