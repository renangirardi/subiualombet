"use client";

import { Icon } from "@/components/art/Icon";
import { messages } from "@/lib/messages/messages";
import buttons from "./draft.module.css";

type Props = {
  id?: string;
  /** Finds the button of a record that has no id of its own. */
  "data-unlisted-undo"?: string;
  /** Whose record it undoes. */
  name: string;
  pending: boolean;
  /** What went wrong with this undo, said right below. */
  problem: string | null;
  onUndo: () => void;
};

/** "Desfazer" beside a death's mark, and its message. */
export function UndoButton(props: Props) {
  const { name, pending, problem, onUndo, ...found } = props;
  const text = messages.death;
  return (
    <>
      <button
        {...found}
        type="button"
        className={buttons.secondary}
        aria-label={text.undoName(name)}
        aria-disabled={pending}
        onClick={onUndo}
      >
        <Icon name="undo" />
        {text.undo}
      </button>
      {problem && (
        <p role="alert" className={buttons.message}>
          {problem}
        </p>
      )}
    </>
  );
}
