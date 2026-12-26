"use client";

import { Icon } from "@/components/art/Icon";
import { messages } from "@/lib/messages/messages";
import type { DeathNotice } from "./deathCalls";
import buttons from "./draft.module.css";
import { deathUndoId } from "./titleIds";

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
  const text = messages.death;
  const problem = problemOf(notice, number);
  return (
    <>
      <button
        id={deathUndoId(number)}
        type="button"
        className={buttons.secondary}
        aria-label={text.undoName(name)}
        aria-disabled={pending}
        onClick={onUndo}
      >
        <Icon name="undo" />
        {text.undo}
      </button>
      {problem && (
        <p role="alert" className={buttons.message}>
          {problem}
        </p>
      )}
    </>
  );
}
