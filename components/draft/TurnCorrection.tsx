"use client";

import { Icon } from "@/components/art/Icon";
import { messages } from "@/lib/messages/messages";
import own from "./correction.module.css";
import { useCorrectionControls } from "./CorrectionProvider";
import { CORRECTION_PROBLEMS } from "./correctionProblems";
import styles from "./draft.module.css";
import { correctButtonId } from "./titleIds";

type Props = {
  year: number;
  startedAt: string;
  number: number;
  name: string;
};

/**
 * Below the name of a turn of the friend looking: the way to correct it, and
 * the answer that arrived after its dialog had closed.
 */
export function TurnCorrection({ name, ...turn }: Props) {
  const { open, pending, notice } = useCorrectionControls();
  const text = messages.correction;
  // `undone` is told below the turn line.
  const late =
    notice?.startedAt === turn.startedAt &&
    notice.number === turn.number &&
    notice.problem !== "undone"
      ? notice.problem
      : null;

  return (
    <>
      {late && (
        // A `span`: the turn's text is phrasing content.
        <span role="alert" className={`${styles.message} ${own.late}`}>
          {CORRECTION_PROBLEMS[late]}
        </span>
      )}
      <button
        id={correctButtonId(turn.number)}
        type="button"
        className={`${styles.secondary} ${own.correct}`}
        aria-label={text.buttonName(name)}
        // Not `disabled`: a closing dialog returns focus here.
        aria-disabled={pending}
        onClick={() => open(turn)}
      >
        <Icon name="correct" />
        {text.button}
      </button>
    </>
  );
}
