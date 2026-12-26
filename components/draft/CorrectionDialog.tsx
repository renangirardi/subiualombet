"use client";

import { useMemo } from "react";
import { messages } from "@/lib/messages/messages";
import { ConfirmCorrection } from "./ConfirmCorrection";
import { useCorrectionControls } from "./CorrectionProvider";
import { NameList } from "./NameList";
import own from "./pick.module.css";
import { useFollowedText } from "./useFollowedText";

type ListProps = {
  saved: string;
  /** The draft's picks, and the turn whose name is corrected. */
  picks: string[];
  number: number;
};

/** The first step: the list of names, starting from the saved one. */
function CorrectionList({ saved, picks, number }: ListProps) {
  const { choose, back } = useCorrectionControls();
  const [search, setSearch] = useFollowedText(saved);
  // The pick being corrected does not count as picked.
  const others = useMemo(
    () => picks.filter((_, index) => index !== number - 1),
    [picks, number],
  );
  const text = messages.correction;

  return (
    <NameList
      title={text.title}
      intro={
        <>
          <p>{text.saved}</p>
          <p className={own.chosen}>{saved}</p>
          <p>{text.hint}</p>
        </>
      }
      search={search}
      onSearch={setSearch}
      picks={others}
      saved={saved}
      onChoose={choose}
      onClose={back}
    />
  );
}

type Props = { startedAt: string; picks: string[] };

/**
 * The correction of one of the board's names, while one is asked for. The saved
 * name comes from the board, so it follows the page an answer brings.
 */
export function CorrectionDialog({ startedAt, picks }: Props) {
  const { editing, chosen } = useCorrectionControls();
  if (editing?.startedAt !== startedAt) return null;
  const { number } = editing;
  const saved = picks[number - 1];
  if (saved === undefined) return null;
  return chosen === null ? (
    <CorrectionList key={number} {...{ saved, picks, number }} />
  ) : (
    <ConfirmCorrection key={number} saved={saved} chosen={chosen} />
  );
}
