"use client";

import { useId } from "react";
import { Icon } from "@/components/art/Icon";
import { messages } from "@/lib/messages/messages";
import { ConfirmButtons } from "./ConfirmButtons";
import { useStalled } from "./ConfirmDialog";
import form from "./correction.module.css";
import { useCorrectionControls } from "./CorrectionProvider";
import styles from "./draft.module.css";
import own from "./pick.module.css";
import { CORRECTION_FIELD_ID, CORRECTION_SAVE_ID } from "./titleIds";
import { useFollowedText } from "./useFollowedText";
import { useModal } from "./useModal";

const MESSAGE_ID = "draft-correction-message";
/** The problems that are about the typed text. */
const ABOUT_TEXT = ["no_letter", "too_long", "name_taken"];

/** The field, what is wrong and the buttons. It starts with the saved name. */
function CorrectionForm({ saved, held, safe }: FormProps) {
  const [typed, setTyped] = useFollowedText(saved);
  const { problem, pending, save, back } = useCorrectionControls();
  const wrong = problem !== null && ABOUT_TEXT.includes(problem);
  const text = messages.correction;

  return (
    <form
      className={`${own.field} ${form.form}`}
      onSubmit={(event) => {
        event.preventDefault();
        save(saved, typed);
      }}
    >
      <label htmlFor={CORRECTION_FIELD_ID}>{text.label}</label>
      <input
        ref={safe}
        id={CORRECTION_FIELD_ID}
        type="text"
        className={own.input}
        autoComplete="off"
        value={typed}
        aria-invalid={wrong || undefined}
        aria-describedby={problem ? MESSAGE_ID : undefined}
        onChange={(event) => setTyped(event.target.value)}
      />
      {problem && (
        <p id={MESSAGE_ID} role="alert" className={styles.message}>
          {text.problems[problem]}
        </p>
      )}
      <ConfirmButtons
        confirmLabel={text.save}
        confirmId={CORRECTION_SAVE_ID}
        icon={<Icon name="correct" />}
        pending={pending}
        held={held}
        onBack={back}
      />
    </form>
  );
}

type FormProps = {
  saved: string;
  /** Closes the way back, while a call is on its way. */
  held: boolean;
  safe: React.RefObject<HTMLInputElement | null>;
};

/** The dialog, in the same native modal as the confirmations. */
function CorrectionBox({ saved }: { saved: string }) {
  const { pending, back } = useCorrectionControls();
  const { dialog, safe } = useModal<HTMLInputElement>();
  const stalled = useStalled(pending);
  const held = pending && !stalled;
  const titleId = useId();
  const detailId = useId();
  const text = messages.correction;

  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby={titleId}
      aria-describedby={detailId}
      // Escape.
      onCancel={(event) => {
        event.preventDefault();
        if (!held) back();
      }}
      // A browser may close it anyway; `open` tells that from a re-run effect.
      onClose={() => {
        if (!dialog.current?.open) back();
      }}
    >
      <p id={titleId}>{text.title}</p>
      <div id={detailId}>
        <p>{text.saved}</p>
        <p className={own.chosen}>{saved}</p>
        <p>{text.hint}</p>
      </div>
      <CorrectionForm saved={saved} held={held} safe={safe} />
    </dialog>
  );
}

type Props = { startedAt: string; picks: string[] };

/**
 * The correction of one of the board's names, while one is asked for. The saved
 * name comes from the board, so it follows the page an answer brings.
 */
export function CorrectionDialog({ startedAt, picks }: Props) {
  const { editing } = useCorrectionControls();
  if (editing?.startedAt !== startedAt) return null;
  const saved = picks[editing.number - 1];
  if (saved === undefined) return null;
  return <CorrectionBox key={editing.number} saved={saved} />;
}
