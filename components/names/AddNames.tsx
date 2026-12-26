"use client";

import { Icon } from "@/components/art/Icon";
import { messages } from "@/lib/messages/messages";
import styles from "../draft/draft.module.css";
import own from "./names.module.css";
import { MESSAGE_ID, NamesMessage } from "./NamesMessage";
import {
  isAboutText,
  useAddNames,
  type AddNamesAction,
  type Turn,
} from "./useAddNames";

const FIELD_ID = "names-field";
const HINT_ID = "names-hint";

/** The field for new names, one per line, and its button. */
export function AddNames(props: { action: AddNamesAction; turn?: Turn }) {
  const { action, turn } = props;
  const { typed, setTyped, outcome, pending, field, add } = useAddNames(
    action,
    turn,
  );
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
        <NamesMessage outcome={outcome} />
        <button
          type="submit"
          className={styles.button}
          // Not `disabled`: the button keeps the focus while it waits.
          aria-disabled={pending || Boolean(turn?.blocked)}
        >
          <Icon name="add" />
          {text.add}
        </button>
      </div>
    </form>
  );
}
