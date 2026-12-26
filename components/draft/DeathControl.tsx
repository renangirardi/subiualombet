"use client";

import { Icon } from "@/components/art/Icon";
import { showDate } from "@/lib/draft/death";
import { messages } from "@/lib/messages/messages";
import styles from "./death.module.css";
import type { DeathNotice } from "./deathCalls";
import buttons from "./draft.module.css";
import { DEATH_RECORD_ID } from "./titleIds";

type Props = {
  year: number;
  /** Whether the draft's year has a valid date yet. */
  open: boolean;
  /** Whether someone listed has no recorded death. */
  anyoneLeft: boolean;
  pending: boolean;
  notice: DeathNotice | null;
  nameOf: (turn: number) => string;
  onRecord: () => void;
};

/** What is said below the button: all but what is by a name or at the top. */
function Said({ notice, nameOf }: Pick<Props, "notice" | "nameOf">) {
  const text = messages.death;
  let done = "";
  if (notice && notice.problem === null) {
    const name = nameOf(notice.number);
    done =
      notice.action === "record"
        ? text.recorded(name, showDate(notice.date))
        : text.removed(name);
  }
  let problem: string | null = null;
  if (notice?.action === "record" && notice.problem === "already_recorded") {
    problem = text.problems.already_recorded;
  } else if (notice?.action === "record" && notice.problem === "failed") {
    problem = text.problems.recordFailed;
  }
  return (
    <>
      <p role="status" className={styles.status}>
        {done}
      </p>
      {problem && (
        <p role="alert" className={buttons.message}>
          {problem}
        </p>
      )}
    </>
  );
}

/** "Registrar morte", or why there is none yet, above the lists. */
export function DeathControl(props: Props) {
  const { year, open, anyoneLeft, pending, onRecord } = props;
  const text = messages.death;
  return (
    <>
      {!open && <p>{text.notOpen(year)}</p>}
      {open && anyoneLeft && (
        <button
          id={DEATH_RECORD_ID}
          type="button"
          className={`${buttons.button} ${styles.record}`}
          // Not `disabled`: a closing dialog returns focus here.
          aria-disabled={pending}
          onClick={onRecord}
        >
          <Icon name="death" />
          {text.button}
        </button>
      )}
      <Said notice={props.notice} nameOf={props.nameOf} />
    </>
  );
}
