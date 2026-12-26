"use client";

import { useId, useState, type FormEvent, type RefObject } from "react";
import { Icon } from "@/components/art/Icon";
import {
  dateLimits,
  dateProblem,
  todayOfGame,
  type DateProblem,
  type Death,
} from "@/lib/draft/death";
import { messages } from "@/lib/messages/messages";
import { ConfirmButtons } from "./ConfirmButtons";
import { useStalled } from "./ConfirmDialog";
import form from "./correction.module.css";
import own from "./death.module.css";
import styles from "./draft.module.css";
import field from "./pick.module.css";
import { DEATH_SAVE_ID } from "./titleIds";
import { useModal } from "./useModal";

const NAME_ID = "death-name";
const DATE_ID = "death-date";
const MESSAGE_ID = "death-message";

/** A friend's names that have no recorded death. */
export type NameGroup = {
  position: number;
  friend: string;
  names: { number: number; name: string }[];
};

type Problem = "no_name" | DateProblem;

type Props = {
  year: number;
  groups: NameGroup[];
  pending: boolean;
  /** The last recording was not saved. */
  failed: boolean;
  onSave: (death: Death) => void;
  onBack: () => void;
};

function problemText(problem: Problem, year: number) {
  const { formProblems } = messages.death;
  return problem === "wrong_year"
    ? formProblems.wrong_year(year)
    : formProblems[problem];
}

type FieldsProps = Pick<Props, "year" | "groups"> & {
  problem: Problem | null;
  first: RefObject<HTMLSelectElement | null>;
};

/** The person and the date, as the friend leaves them. */
function Fields({ year, groups, problem, first }: FieldsProps) {
  // Once, as the dialog opens.
  const [today] = useState(() => todayOfGame(new Date()));
  const wrong = (isName: boolean) =>
    problem !== null && (problem === "no_name") === isName
      ? { "aria-invalid": true, "aria-describedby": MESSAGE_ID }
      : {};
  const text = messages.death;
  return (
    <>
      <label htmlFor={NAME_ID}>{text.nameLabel}</label>
      <select
        ref={first}
        id={NAME_ID}
        name="number"
        className={field.input}
        defaultValue=""
        {...wrong(true)}
      >
        <option value="">{text.noOne}</option>
        {groups.map((group) => (
          <optgroup key={group.position} label={group.friend}>
            {group.names.map(({ number, name }) => (
              <option key={number} value={number}>
                {name}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      <label htmlFor={DATE_ID}>{text.dateLabel}</label>
      <input
        id={DATE_ID}
        name="date"
        type="date"
        className={`${field.input} ${own.date}`}
        defaultValue={today.startsWith(`${year}-`) ? today : ""}
        {...dateLimits(year, today)}
        {...wrong(false)}
      />
    </>
  );
}

/** The form's own check: what is wrong with it, or nothing is. */
function useDeathForm(year: number, onSave: Props["onSave"]) {
  const [problem, setProblem] = useState<Problem | null>(null);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = event.currentTarget;
    const data = new FormData(fields);
    const number = Number(data.get("number"));
    // Empty also while a date is incomplete.
    const date = String(data.get("date"));
    const found = !number
      ? "no_name"
      : dateProblem(date, year, todayOfGame(new Date()));
    setProblem(found);
    if (!found) return onSave({ number, date });
    const id = found === "no_name" ? NAME_ID : DATE_ID;
    fields.querySelector<HTMLElement>(`#${id}`)!.focus();
  }

  return { problem, submit };
}

type FormProps = Props & {
  /** Closes the way back, while a call is on its way. */
  held: boolean;
  first: RefObject<HTMLSelectElement | null>;
};

/** The fields, what is wrong and the buttons. */
function DeathForm(props: FormProps) {
  const { year, groups, pending, failed, held, first, onBack } = props;
  const { problem, submit } = useDeathForm(year, (death) => {
    if (!pending) props.onSave(death);
  });
  const text = messages.death;
  let said: string | null = null;
  if (problem) said = problemText(problem, year);
  else if (failed) said = text.problems.recordFailed;

  return (
    <form
      className={`${field.field} ${form.form}`}
      noValidate
      onSubmit={submit}
    >
      <Fields year={year} groups={groups} problem={problem} first={first} />
      {said && (
        <p id={MESSAGE_ID} role="alert" className={styles.message}>
          {said}
        </p>
      )}
      <ConfirmButtons
        confirmLabel={text.confirm}
        confirmId={DEATH_SAVE_ID}
        icon={<Icon name="death" />}
        pending={pending}
        held={held}
        onBack={onBack}
      />
    </form>
  );
}

/** The dialog that records a death, in a native modal. */
export function RecordDeathDialog(props: Props) {
  const { pending, onBack } = props;
  const { dialog, safe } = useModal<HTMLSelectElement>();
  const stalled = useStalled(pending);
  const held = pending && !stalled;
  const titleId = useId();
  const detailId = useId();
  const text = messages.death;

  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby={titleId}
      aria-describedby={detailId}
      // Escape.
      onCancel={(event) => {
        event.preventDefault();
        if (!held) onBack();
      }}
      // A browser may close it anyway; `open` tells that from a re-run effect.
      onClose={() => {
        if (!dialog.current?.open) onBack();
      }}
    >
      <p id={titleId}>{text.title}</p>
      <div id={detailId}>
        <p>{text.check}</p>
        <p>{text.forAll}</p>
      </div>
      <DeathForm {...props} held={held} first={safe} />
    </dialog>
  );
}
