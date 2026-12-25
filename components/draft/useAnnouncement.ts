import { useState } from "react";
import type { Notice } from "@/hooks/seasonPoller";
import { describeChange, type TurnNews } from "@/lib/draft/describeChange";
import type { Shown } from "@/lib/draft/liveBoard";
import { messages } from "@/lib/messages/messages";

type OwnSave = Parameters<typeof describeChange>[2];
const text = messages.live;
const named = (friend: string) => friend || messages.draft.nameless;

export const noticeText = (notice: NonNullable<Notice>) =>
  notice === "paused" ? [text.paused] : [...text.disconnected];

function turnText(turn: TurnNews): string {
  if (turn.kind === "over") return messages.board.over;
  if (turn.kind === "yours") return messages.board.yourTurn;
  return text[turn.kind](named(turn.friend));
}

function changeText(before: Shown, now: Shown, ownSave: OwnSave) {
  const change = describeChange(before, now, ownSave);
  if (!change) return null;
  if (change.kind === "undone") return text.undone(change.year);
  const news =
    change.kind === "picked"
      ? text.picked(named(change.friend), change.name)
      : change.kind === "picks"
        ? text.picks(change.count)
        : text[change.kind](change.year);
  return `${news} ${turnText(change.turn)}`;
}

function noticeNews(before: Notice, now: Notice) {
  if (before === now) return null;
  if (now) return noticeText(now).join(" ");
  return before === "disconnected" ? text.reconnected : null;
}

type Page = { board: Shown; notice: Notice };

/**
 * What to read out: the difference between what was last said and the page as
 * it is. While `held`, by a dialog that makes the page inert, nothing is said.
 * `count` tells one announcement from an equal one before it.
 */
export function useAnnouncement(page: Page, held: boolean, ownSave: OwnSave) {
  const [said, setSaid] = useState({ ...page, message: "", count: 0 });
  const { board, notice } = page;
  if (!held && (said.board !== board || said.notice !== notice)) {
    const news = [
      noticeNews(said.notice, notice),
      changeText(said.board, board, ownSave),
    ].filter((part) => part !== null);
    // A notice that goes without news leaves nothing to read.
    const cleared = said.notice !== notice ? "" : said.message;
    setSaid({
      board,
      notice,
      message: news.length > 0 ? news.join(" ") : cleared,
      count: said.count + (news.length > 0 ? 1 : 0),
    });
  }
  return said;
}
