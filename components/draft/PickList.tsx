"use client";

import { useCallback, useEffect, useId, type RefObject } from "react";
import { useVisibleViewport } from "@/hooks/useVisibleViewport";
import type { ListedTurn } from "@/lib/draft/listClosing";
import { messages } from "@/lib/messages/messages";
import styles from "./draft.module.css";
import own from "./pickList.module.css";
import { usePickControls } from "./PickProvider";
import { PickSearch } from "./PickSearch";
import { useModal } from "./useModal";

type Props = {
  turn: ListedTurn;
  picks: string[];
  search: string;
  onSearch: (text: string) => void;
};

/** The modal, with the focus on the search field and its text selected. */
function useSearchModal() {
  const { dialog, safe } = useModal<HTMLInputElement>();
  // After the one that opens and focuses, so that typing replaces the text.
  useEffect(() => safe.current?.select(), [safe]);
  useVisibleViewport(dialog as RefObject<HTMLElement | null>);
  return { dialog, safe };
}

/** The dialog that chooses a turn's name among the registered ones. */
export function PickList({ turn, picks, search, onSearch }: Props) {
  const { closeList, choose } = usePickControls();
  const { dialog, safe } = useSearchModal();
  const titleId = useId();
  const { year, startedAt, number } = turn;
  const onChoose = useCallback(
    (name: string) => choose({ year, startedAt, number }, name),
    [choose, year, startedAt, number],
  );

  return (
    <dialog
      ref={dialog}
      className={`${styles.dialog} ${own.dialog}`}
      aria-labelledby={titleId}
      // Escape.
      onCancel={(event) => {
        event.preventDefault();
        closeList();
      }}
      // A browser may close it anyway; `open` tells that from a re-run effect.
      onClose={() => {
        if (!dialog.current?.open) closeList();
      }}
    >
      <p id={titleId} className={own.title}>
        {messages.pick.list.title}
      </p>
      <button
        type="button"
        className={`${styles.secondary} ${own.back}`}
        onClick={closeList}
      >
        {messages.draft.back}
      </button>
      <PickSearch
        field={safe}
        search={search}
        onSearch={onSearch}
        picks={picks}
        onChoose={onChoose}
      />
    </dialog>
  );
}
