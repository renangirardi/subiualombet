"use client";

import { useState, type FormEvent, type RefObject } from "react";
import { Icon } from "@/components/art/Icon";
import {
  dateProblem,
  showDate,
  todayOfGame,
  type DateProblem,
  type Death,
} from "@/lib/draft/death";
import { extraRoundMessages } from "@/lib/messages/extraRoundMessages";
import { messages } from "@/lib/messages/messages";
import { ConfirmButtons } from "./ConfirmButtons";
import form from "./correction.module.css";
import { DeathDateField } from "./DeathDateField";
import { DeathDialog, useDeathDialog } from "./DeathDialog";
import styles from "./draft.module.css";
import field from "./pick.module.css";
import { DEATH_SAVE_ID } from "./titleIds";

const NAME_ID = "death-name";
const DATE_ID = "death-date";
const MESSAGE_ID = "death-message";

/** A friend's names that have no recorded death. */
export type NameGroup = {
  position: number;
  friend: string;
  /** `pickedOn`, of an extra name only: no earlier date counts. */
  names: { number: number; name: string; pickedOn?: string }[];
};

type Problem = "no_name" | DateProblem | { pickedOn: string };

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
  if (typeof problem === "object") {
    return extraRoundMessages.beforePick(showDate(problem.pickedOn));
  }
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
      <DeathDateField id={DATE_ID} year={year} {...wrong(false)} />
    </>
  );
}

/** What is wrong with a death of this name on this date, or null. */
function problemOf(
  { number, date }: Death,
  year: number,
  groups: NameGroup[],
): Problem | null {
  if (!number) return "no_name";
  const wrong = dateProblem(date, year, todayOfGame(new Date()));
  if (wrong) return wrong;
  const names = groups.flatMap((group) => group.names);
  const pickedOn = names.find((each) => each.number === number)?.pickedOn;
  return pickedOn && date < pickedOn ? { pickedOn } : null;
}

/** The form's own check: what is wrong with it, or nothing is. */
function useDeathForm(
  year: number,
  groups: NameGroup[],
  onSave: Props["onSave"],
) {
  const [problem, setProblem] = useState<Problem | null>(null);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = event.currentTarget;
    const data = new FormData(fields);
    const number = Number(data.get("number"));
    // Empty also while a date is incomplete.
    const date = String(data.get("date"));
    const found = problemOf({ number, date }, year, groups);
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
  const { problem, submit } = useDeathForm(year, groups, (death) => {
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
  const { dialog, first, held } = useDeathDialog<HTMLSelectElement>(pending);

  return (
    <DeathDialog
      dialog={dialog}
      title={messages.death.title}
      held={held}
      onBack={onBack}
    >
      <DeathForm {...props} held={held} first={first} />
    </DeathDialog>
  );
}
