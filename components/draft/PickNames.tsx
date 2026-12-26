"use client";

import { memo } from "react";
import { messages } from "@/lib/messages/messages";
import type { IndexedName } from "@/lib/names/searchNames";
import own from "./pickNames.module.css";

type Props = {
  names: IndexedName[];
  /** The normalized names picked in the draft. */
  picked: ReadonlySet<string>;
  /** For a correction: the saved name, marked where spelled exactly so. */
  saved?: string;
  onChoose: (name: string) => void;
};

/**
 * The names as a plain list of buttons, in the order given. Memoized: a key
 * typed draws the field before it filters up to a thousand of them.
 */
export const PickNames = memo(function PickNames(props: Props) {
  const { names, picked, saved, onChoose } = props;
  return (
    <ul className={own.list}>
      {names.map(({ name, normalized }) => {
        const mark =
          (name === saved && messages.correction.savedMark) ||
          (picked.has(normalized) && messages.pick.list.picked);
        return (
          <li key={name} className={own.item}>
            <button
              type="button"
              className={own.name}
              // Not `disabled`: a focused name keeps the focus when picked.
              aria-disabled={mark ? true : undefined}
              onClick={() => !mark && onChoose(name)}
            >
              {name}
              {mark && " "}
              {mark && <span className={own.mark}>{mark}</span>}
            </button>
          </li>
        );
      })}
    </ul>
  );
});
