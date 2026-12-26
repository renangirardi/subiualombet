"use client";

import { Icon } from "@/components/art/Icon";
import type { OverView } from "@/lib/draft/captain";
import { showDate } from "@/lib/draft/death";
import { samePerson, type UnlistedDeath } from "@/lib/draft/unlistedDeath";
import { messages } from "@/lib/messages/messages";
import { unlistedMessages } from "@/lib/messages/unlistedMessages";
import styles from "../lists/lists.module.css";
import { ConfirmDeathUndo } from "./ConfirmDeathUndo";
import own from "./death.module.css";
import buttons from "./draft.module.css";
import { RecordSaid } from "./RecordSaid";
import { RecordUnlistedDialog } from "./RecordUnlistedDialog";
import { UNLISTED_RECORD_ID } from "./titleIds";
import { UndoButton } from "./UndoButton";
import type { UnlistedNotice } from "./unlistedCalls";
import type { RecordProblem, UnlistedControls } from "./useUnlistedDeaths";

/** What is said below the button: all but what is by a name or at the top. */
function Said(props: {
  notice: UnlistedNotice | null;
  deaths: readonly UnlistedDeath[];
}) {
  const { notice, deaths } = props;
  const text = messages.death;
  let done = "";
  if (notice && notice.problem === null) {
    // The first spelling stays, so say the name as the page has it.
    const kept = deaths.find((each) => samePerson(each.name, notice.name));
    const name = kept?.name ?? notice.name;
    done =
      notice.action === "record"
        ? text.recorded(name, showDate(notice.date))
        : text.removed(name);
  }
  let problem: string | null = null;
  if (notice?.action === "record") {
    if (notice.problem === "already_recorded") {
      problem = text.problems.already_recorded;
    } else if (notice.problem === "on_list") {
      problem = unlistedMessages.onList;
    } else if (notice.problem === "failed") {
      problem = text.problems.recordFailed;
    }
  }
  return <RecordSaid done={done} problem={problem} />;
}

/** What went wrong with the undo of this record, if that is what was said. */
function problemOf(notice: UnlistedNotice | null, name: string) {
  if (notice?.action !== "undo" || !samePerson(notice.name, name)) return null;
  const { problems } = messages.death;
  if (notice.problem === "changed") return problems.changed;
  return notice.problem === "failed" ? problems.undoFailed : null;
}

type ListProps = {
  deaths: readonly UnlistedDeath[];
  pending: boolean;
  notice: UnlistedNotice | null;
  onUndo: (death: UnlistedDeath) => void;
};

function Recorded({ deaths, pending, notice, onUndo }: ListProps) {
  if (deaths.length === 0) return <p>{unlistedMessages.none}</p>;
  return (
    <ul className={styles.lists}>
      {deaths.map((death) => (
        <li key={death.name} className={styles.card}>
          <span className={styles.name}>{death.name}</span>
          {/* The card may be taller than its content: these stay together. */}
          <div>
            <div className={styles.death}>
              <span className={styles.mark}>
                <Icon name="death" />
                {messages.death.mark(showDate(death.date))}
              </span>
              <UndoButton
                data-unlisted-undo={death.name}
                name={death.name}
                pending={pending}
                problem={problemOf(notice, death.name)}
                onUndo={() => onUndo(death)}
              />
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

type Props = {
  view: OverView;
  unlisted: UnlistedControls;
  /** While true, a death or a captain's choice is on its way. */
  pending: boolean;
};

/** The dialog that records, or the question before an undo. */
function Dialogs({ view, unlisted, pending }: Props) {
  const { record, undo } = unlisted;
  const { year, startedAt } = view;
  const { confirming } = undo;
  return (
    <>
      {record.open && (
        <RecordUnlistedDialog
          year={year}
          pending={pending}
          refused={record.kept as RecordProblem | null}
          onSave={(death) => record.save({ ...death, year, startedAt })}
          onBack={record.back}
        />
      )}
      {confirming && (
        <ConfirmDeathUndo
          name={confirming.name}
          date={confirming.date}
          pending={pending}
          onConfirm={() => undo.confirm(confirming)}
          onBack={undo.back}
        />
      )}
    </>
  );
}

/** The deaths of people in no list, with what records and undoes one. */
export function UnlistedDeaths(props: Props) {
  const { view, unlisted, pending } = props;
  const { year, startedAt, unlisted: deaths = [] } = view;
  const text = unlistedMessages;
  return (
    <>
      <section className={styles.section}>
        <h2>{text.heading}</h2>
        <p>{text.intro}</p>
        <button
          id={UNLISTED_RECORD_ID}
          type="button"
          className={`${buttons.button} ${own.record}`}
          // Not `disabled`: a closing dialog returns focus here.
          aria-disabled={pending}
          onClick={() => {
            if (!pending) unlisted.openRecord();
          }}
        >
          <Icon name="death" />
          {text.button}
        </button>
        <Said notice={unlisted.notice} deaths={deaths} />
        <Recorded
          deaths={deaths}
          pending={pending}
          notice={unlisted.notice}
          onUndo={({ name, date }) => {
            if (!pending) unlisted.askUndo({ year, startedAt, name, date });
          }}
        />
      </section>
      <Dialogs {...props} />
    </>
  );
}
