"use client";

import { useEffect, useId, useState, type RefObject } from "react";
import { FriendAvatar } from "@/components/art/FriendAvatar";
import { isOwnPick, type ToldPick } from "@/lib/draft/announcement";
import { turnNews } from "@/lib/draft/describeChange";
import type { BoardView } from "@/lib/draft/draftState";
import { turnPosition } from "@/lib/draft/turnPosition";
import { announcementMessages as text } from "@/lib/messages/announcementMessages";
import own from "./announcement.module.css";
import styles from "./draft.module.css";
import { focusTurnLine } from "./focusHeading";
import { Spoken } from "./Spoken";
import { PICK_BUTTON_ID } from "./titleIds";
import { named, turnText, useAnnouncement } from "./useAnnouncement";
import { useModal } from "./useModal";

/**
 * On one's own turn, the button that chooses a name; else where the focus was,
 * or the turn line if that left the page or it was on nothing.
 */
function giveFocusBack(before: Element | null) {
  const pick = document.getElementById(PICK_BUTTON_ID);
  if (pick) return pick.focus();
  const there = before?.isConnected && before !== document.body;
  if (there) (before as HTMLElement).focus({ preventScroll: true });
  else focusTurnLine({ preventScroll: true });
}

/** An element of the page that stays when the dialog goes. */
type Outlives = RefObject<Element | null>;

/**
 * The modal, with the focus on its button, and given back as it closes, not as
 * the page is left.
 */
function useAnnouncementModal(outlives: Outlives) {
  const { dialog, safe } = useModal();
  // Read as the dialog is first drawn, before it takes the focus.
  const [before] = useState(() => document.activeElement);

  useEffect(() => {
    const box = dialog.current!;
    // Copied here only for the lint rule `react-hooks/exhaustive-deps`.
    const page = outlives.current;
    return () => {
      // The dialog is still there when React only runs the effect again. The
      // cleanup runs after the removal, so `page` is gone if the page was left.
      if (!box.isConnected && page?.isConnected) giveFocusBack(before);
    };
  }, [dialog, before, outlives]);

  return { dialog, safe };
}

/** What arrives while the dialog is open, in the sentences of `status`. */
function Arrived({ board }: { board: BoardView }) {
  const said = useAnnouncement({ board, notice: null }, false, (_, number) =>
    isOwnPick(board, number),
  );
  return <Spoken {...said} inDialog />;
}

function turnSentence(board: BoardView) {
  const turn = turnNews(board);
  return turn.kind === "yours" ? text.yourTurn : turnText(turn);
}

type HighlightProps = {
  board: BoardView;
  pick: ToldPick;
  /** What holds the words: a paragraph alone, a part of a list's line. */
  as: "p" | "span";
  id?: string;
};

/** The latest pick: who made it, with their picture, and the name large. */
function Highlight({ board, pick, as: Words, id }: HighlightProps) {
  const position = turnPosition(pick.number);
  const player = board.players.find((each) => each.position === position)!;
  return (
    <>
      <FriendAvatar
        size="small"
        listPosition={player.listPosition}
        name={player.name}
        photoUrl={player.imageUrl}
      />
      <Words id={id}>
        {text.said(named(pick.friend))}{" "}
        <span className={own.name}>{pick.name}</span>
      </Words>
    </>
  );
}

type PicksProps = {
  board: BoardView;
  picks: ToldPick[];
  nameId: string;
  restId: string;
};

/**
 * The picks and the turn: what names the dialog, one pick or the title of
 * several, and what describes it.
 */
function Picks({ board, picks, nameId, restId }: PicksProps) {
  const latest = picks[picks.length - 1];
  const one = picks.length === 1;
  return (
    <>
      {one ? (
        <div className={own.highlight}>
          <Highlight board={board} pick={latest} as="p" id={nameId} />
        </div>
      ) : (
        <p id={nameId}>{text.several}</p>
      )}
      <div id={restId}>
        {!one && (
          <ul className={own.lines}>
            {picks.map((pick) =>
              pick === latest ? (
                <li key={pick.number} className={own.highlight}>
                  <Highlight board={board} pick={pick} as="span" />
                </li>
              ) : (
                <li key={pick.number}>
                  {text.pick(named(pick.friend), pick.name)}
                </li>
              ),
            )}
          </ul>
        )}
        <p className={own.turn}>{turnSentence(board)}</p>
      </div>
    </>
  );
}

type Props = {
  board: BoardView;
  picks: ToldPick[];
  onClose: () => void;
  outlives: Outlives;
};

/** Who picked what since the friend was last told, and whose turn it is. */
export function Announcement({ board, picks, onClose, outlives }: Props) {
  const { dialog, safe } = useAnnouncementModal(outlives);
  const nameId = useId();
  const restId = useId();
  return (
    <dialog
      ref={dialog}
      className={`${styles.dialog} ${own.dialog}`}
      aria-labelledby={nameId}
      aria-describedby={restId}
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
      <Picks board={board} picks={picks} nameId={nameId} restId={restId} />
      <Arrived board={board} />
      <div className={own.actions}>
        <button
          ref={safe}
          type="button"
          className={styles.button}
          onClick={onClose}
        >
          {text.close}
        </button>
      </div>
    </dialog>
  );
}
