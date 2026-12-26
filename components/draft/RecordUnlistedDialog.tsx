"use client";

import { useState, type FormEvent, type RefObject } from "react";
import { Icon } from "@/components/art/Icon";
import { dateProblem, todayOfGame, type DateProblem } from "@/lib/draft/death";
import { cleanPickName } from "@/lib/draft/pickName";
import type { UnlistedDeath } from "@/lib/draft/unlistedDeath";
import { messages } from "@/lib/messages/messages";
import { unlistedMessages } from "@/lib/messages/unlistedMessages";
import { ConfirmButtons } from "./ConfirmButtons";
import form from "./correction.module.css";
import { DeathDateField } from "./DeathDateField";
import { DeathDialog, useDeathDialog } from "./DeathDialog";
import styles from "./draft.module.css";
import field from "./pick.module.css";
import { UNLISTED_SAVE_ID } from "./titleIds";
import { UNLISTED_NAME_ID, type RecordProblem } from "./useUnlistedDeaths";

const DATE_ID = "unlisted-date";
const MESSAGE_ID = "unlisted-message";

type Problem = "no_letter" | "too_long" | DateProblem;

type Props = {
  year: number;
  pending: boolean;
  /** What the server said of the last recording, which was not saved. */
  refused: RecordProblem | null;
  onSave: (death: UnlistedDeath) => void;
  onBack: () => void;
};

const isName = (problem: Problem) =>
  problem === "no_letter" || problem === "too_long";

function problemText(problem: Problem, year: number) {
  if (problem === "no_letter" || problem === "too_long") {
    return messages.pick.problems[problem];
  }
  const { formProblems } = messages.death;
  return problem === "wrong_year"
    ? formProblems.wrong_year(year)
    : formProblems[problem];
}

function refusalText(refused: RecordProblem) {
  return refused === "on_list"
    ? unlistedMessages.onList
    : messages.death.problems.recordFailed;
}

/** The form's own check: what is wrong with it, or nothing is. */
function useUnlistedForm(year: number, onSave: Props["onSave"]) {
  const [problem, setProblem] = useState<Problem | null>(null);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = event.currentTarget;
    const data = new FormData(fields);
    const typed = cleanPickName(String(data.get("name")));
    // Empty also while a date is incomplete.
    const date = String(data.get("date"));
    const found =
      typed.problem ?? dateProblem(date, year, todayOfGame(new Date()));
    setProblem(found);
    if (typed.problem === null && !found) {
      return onSave({ name: typed.name, date });
    }
    const id = typed.problem ? UNLISTED_NAME_ID : DATE_ID;
    fields.querySelector<HTMLElement>(`#${id}`)!.focus();
  }

  return { problem, submit };
}

type FormProps = Props & {
  /** Closes the way back, while a call is on its way. */
  held: boolean;
  first: RefObject<HTMLInputElement | null>;
};

/** The fields, what is wrong and the buttons. */
function UnlistedForm(props: FormProps) {
  const { year, pending, refused, held, first, onBack } = props;
  const { problem, submit } = useUnlistedForm(year, (death) => {
    if (!pending) props.onSave(death);
  });
  let said: string | null = null;
  if (problem) said = problemText(problem, year);
  else if (refused) said = refusalText(refused);
  const wrong = (atName: boolean) => {
    const here = problem
      ? isName(problem) === atName
      : atName && refused === "on_list";
    return here ? { "aria-invalid": true, "aria-describedby": MESSAGE_ID } : {};
  };

  return (
    <form
      className={`${field.field} ${form.form}`}
      noValidate
      onSubmit={submit}
    >
      <label htmlFor={UNLISTED_NAME_ID}>{unlistedMessages.nameLabel}</label>
      <input
        ref={first}
        id={UNLISTED_NAME_ID}
        name="name"
        type="text"
        autoComplete="off"
        className={field.input}
        {...wrong(true)}
      />
      <DeathDateField id={DATE_ID} year={year} {...wrong(false)} />
      {said && (
        <p id={MESSAGE_ID} role="alert" className={styles.message}>
          {said}
        </p>
      )}
      <ConfirmButtons
        confirmLabel={messages.death.confirm}
        confirmId={UNLISTED_SAVE_ID}
        icon={<Icon name="death" />}
        pending={pending}
        held={held}
        onBack={onBack}
      />
    </form>
  );
}

/** The dialog that records the death of someone in no list. */
export function RecordUnlistedDialog(props: Props) {
  const { pending, onBack } = props;
  const { dialog, first, held } = useDeathDialog<HTMLInputElement>(pending);

  return (
    <DeathDialog
      dialog={dialog}
      title={unlistedMessages.title}
      held={held}
      onBack={onBack}
    >
      <UnlistedForm {...props} held={held} first={first} />
    </DeathDialog>
  );
}
