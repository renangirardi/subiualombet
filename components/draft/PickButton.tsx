"use client";

import { useState } from "react";
import { Icon } from "@/components/art/Icon";
import { messages } from "@/lib/messages/messages";
import styles from "./draft.module.css";
import own from "./pick.module.css";
import { PickList } from "./PickList";
import { PickMessage } from "./PickMessage";
import { usePickControls } from "./PickProvider";
import { PICK_BUTTON_ID } from "./titleIds";

type Props = {
  year: number;
  startedAt: string;
  number: number;
  /** The names picked so far in this draft. */
  picks: string[];
};

/**
 * The choosing of one turn's name. The board gives each turn a new one, with an
 * empty search.
 */
export function PickButton({ picks, ...turn }: Props) {
  const [search, setSearch] = useState("");
  const { listed, openList, pending, button } = usePickControls();
  const open =
    listed?.startedAt === turn.startedAt && listed.number === turn.number;

  return (
    <div className={own.field}>
      <PickMessage />
      <button
        ref={button}
        id={PICK_BUTTON_ID}
        type="button"
        className={styles.button}
        // Not `disabled`: a closing confirmation returns focus here.
        aria-disabled={pending}
        aria-haspopup="dialog"
        onClick={() => openList(turn)}
      >
        <Icon name="pick" />
        {messages.pick.choose}
      </button>
      {open && (
        <PickList
          turn={turn}
          picks={picks}
          search={search}
          onSearch={setSearch}
        />
      )}
    </div>
  );
}
