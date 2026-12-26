"use client";

import { memo } from "react";
import { messages } from "@/lib/messages/messages";
import type { IndexedName } from "@/lib/names/searchNames";
import own from "./pickNames.module.css";

type Props = {
  names: IndexedName[];
  /** The normalized names picked in the draft. */
  picked: ReadonlySet<string>;
  onChoose: (name: string) => void;
};

/**
 * The names as a plain list of buttons, in the order given. Memoized: a key
 * typed draws the field before it filters up to a thousand of them.
 */
export const PickNames = memo(function PickNames(props: Props) {
  const { names, picked, onChoose } = props;
  return (
    <ul className={own.list}>
      {names.map(({ name, normalized }) => {
        const taken = picked.has(normalized);
        return (
          <li key={name} className={own.item}>
            <button
              type="button"
              className={own.name}
              // Not `disabled`: a focused name keeps the focus when picked.
              aria-disabled={taken || undefined}
              onClick={() => !taken && onChoose(name)}
            >
              {name}
              {taken && " "}
              {taken && (
                <span className={own.mark}>{messages.pick.list.picked}</span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
});
