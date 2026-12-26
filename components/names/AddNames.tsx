"use client";

import { Icon } from "@/components/art/Icon";
import { messages } from "@/lib/messages/messages";
import styles from "../draft/draft.module.css";
import own from "./names.module.css";
import {
  isAboutText,
  useAddNames,
  type AddNamesAction,
  type Outcome,
} from "./useAddNames";

const FIELD_ID = "names-field";
const HINT_ID = "names-hint";
const MESSAGE_ID = "names-message";

/** Up to three sentences: added, then repeated and invalid when there are any. */
function result({
  added,
  repeated,
  invalid,
}: Extract<Outcome, { problem: null }>) {
  const text = messages.names;
  return [
    text.added(added),
    repeated.length > 0 && text.repeated(repeated),
    invalid.length > 0 && text.invalid(invalid.length),
  ]
    .filter(Boolean)
    .join(" ");
}

/** The result of a sending, or what stopped it. */
function Message({ outcome }: { outcome: Outcome | null }) {
  return (
    <div id={MESSAGE_ID}>
      {/* On the page from the start, or its first text may not be read out. */}
      <div role="status">
        {outcome?.problem === null && (
          <p className={own.message}>{result(outcome)}</p>
        )}
      </div>
      {outcome && outcome.problem !== null && (
        <p role="alert" className={own.message}>
          {messages.names.problems[outcome.problem]}
        </p>
      )}
    </div>
  );
}

/** The field for new names, one per line, and its button. */
export function AddNames({ action }: { action: AddNamesAction }) {
  const { typed, setTyped, outcome, pending, field, add } = useAddNames(action);
  const text = messages.names;
  const wrong = isAboutText(outcome);

  return (
    // `dialog`: without scripts, and outside a dialog, a submit does nothing.
    <form
      method="dialog"
      className={own.form}
      onSubmit={(event) => {
        event.preventDefault();
        add();
      }}
    >
      <label htmlFor={FIELD_ID}>{text.label}</label>
      <p id={HINT_ID}>
        {text.hint} {text.check}
      </p>
      <textarea
        ref={field}
        id={FIELD_ID}
        className={own.input}
        rows={8}
        autoComplete="off"
        value={typed}
        readOnly={pending}
        aria-invalid={wrong || undefined}
        aria-describedby={wrong ? `${HINT_ID} ${MESSAGE_ID}` : HINT_ID}
        onChange={(event) => setTyped(event.target.value)}
      />
      <div className={own.send}>
        <Message outcome={outcome} />
        <button
          type="submit"
          className={styles.button}
          // Not `disabled`: the button keeps the focus while it waits.
          aria-disabled={pending}
        >
          <Icon name="add" />
          {text.add}
        </button>
      </div>
    </form>
  );
}
