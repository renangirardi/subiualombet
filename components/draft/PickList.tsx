"use client";

import { useCallback } from "react";
import type { ListedTurn } from "@/lib/draft/listClosing";
import { messages } from "@/lib/messages/messages";
import { NameList } from "./NameList";
import { usePickControls } from "./PickProvider";

type Props = {
  turn: ListedTurn;
  picks: string[];
  search: string;
  onSearch: (text: string) => void;
};

/** The list that chooses a turn's name. */
export function PickList({ turn, ...search }: Props) {
  const { closeList, choose } = usePickControls();
  const { year, startedAt, number } = turn;
  const onChoose = useCallback(
    (name: string) => choose({ year, startedAt, number }, name),
    [choose, year, startedAt, number],
  );

  return (
    <NameList
      title={messages.pick.list.title}
      {...search}
      onChoose={onChoose}
      onClose={closeList}
    />
  );
}
