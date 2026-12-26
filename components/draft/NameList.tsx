"use client";

import { useEffect, useId, type ReactNode } from "react";
import { useVisibleViewport } from "@/hooks/useVisibleViewport";
import { messages } from "@/lib/messages/messages";
import styles from "./draft.module.css";
import own from "./pickList.module.css";
import { PickSearch } from "./PickSearch";
import { useModal } from "./useModal";

type Props = {
  title: string;
  /** What comes before the search, read out with the title. */
  intro?: ReactNode;
  search: string;
  onSearch: (text: string) => void;
  picks: string[];
  saved?: string;
  onChoose: (name: string) => void;
  onClose: () => void;
};

/** The modal, with the focus on the search field and its text selected. */
function useSearchModal() {
  const { dialog, safe } = useModal<HTMLInputElement>();
  // After the one that opens and focuses, so that typing replaces the text.
  useEffect(() => safe.current?.select(), [safe]);
  useVisibleViewport(dialog);
  return { dialog, safe };
}

/** The dialog that chooses a name among the registered ones. */
export function NameList({ title, intro, onClose, ...search }: Props) {
  const { dialog, safe } = useSearchModal();
  const titleId = useId();
  const introId = useId();

  return (
    <dialog
      ref={dialog}
      className={`${styles.dialog} ${own.dialog}`}
      aria-labelledby={titleId}
      aria-describedby={intro ? introId : undefined}
      // Escape.
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      // A browser may close it anyway; `open` tells that from a re-run effect.
      onClose={() => {
        if (!dialog.current?.open) onClose();
      }}
    >
      <p id={titleId} className={own.title}>
        {title}
      </p>
      <button
        type="button"
        className={`${styles.secondary} ${own.back}`}
        onClick={onClose}
      >
        {messages.draft.back}
      </button>
      {intro && (
        <div id={introId} className={own.intro}>
          {intro}
        </div>
      )}
      <PickSearch field={safe} {...search} />
    </dialog>
  );
}
