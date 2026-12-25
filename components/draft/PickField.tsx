"use client";

import { useState } from "react";
import { Icon } from "@/components/art/Icon";
import { messages } from "@/lib/messages/messages";
import styles from "./draft.module.css";
import own from "./pick.module.css";
import { PickMessage } from "./PickMessage";
import { usePickControls } from "./PickProvider";
import { PICK_FIELD_ID } from "./titleIds";

type Props = { year: number; startedAt: string; number: number };

const MESSAGE_ID = "draft-pick-message";
/** The problems that are about the typed text. */
const ABOUT_TEXT = ["no_letter", "too_long", "name_taken"];

/** The name of one turn. The board gives each turn a new, empty field. */
export function PickField(turn: Props) {
  const [typed, setTyped] = useState("");
  const { choose, problem, pending, button } = usePickControls();
  const wrong = problem !== null && ABOUT_TEXT.includes(problem);

  return (
    // `dialog`: without scripts, and outside a dialog, a submit does nothing.
    <form
      method="dialog"
      className={own.field}
      onSubmit={(event) => {
        event.preventDefault();
        choose(turn, typed);
      }}
    >
      <label htmlFor={PICK_FIELD_ID}>{messages.pick.label}</label>
      <input
        id={PICK_FIELD_ID}
        type="text"
        className={own.input}
        autoComplete="off"
        value={typed}
        aria-invalid={wrong || undefined}
        aria-describedby={problem ? MESSAGE_ID : undefined}
        onChange={(event) => setTyped(event.target.value)}
      />
      <PickMessage id={MESSAGE_ID} />
      <button
        ref={button}
        type="submit"
        className={styles.button}
        // Not `disabled`: a closing confirmation returns focus here.
        aria-disabled={pending}
      >
        <Icon name="pick" />
        {messages.pick.choose}
      </button>
    </form>
  );
}
