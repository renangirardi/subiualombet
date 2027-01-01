import { useState } from "react";
import type { Notice } from "@/hooks/seasonPoller";
import { describeChange, type TurnNews } from "@/lib/draft/describeChange";
import { describeHomeChange } from "@/lib/draft/describeHomeChange";
import type { DraftState } from "@/lib/draft/draftState";
import type { Shown } from "@/lib/draft/liveBoard";
import { extraRoundMessages } from "@/lib/messages/extraRoundMessages";
import { messages } from "@/lib/messages/messages";

type OwnSave = Parameters<typeof describeChange>[2];
const text = messages.live;
export const named = (friend: string) => friend || messages.draft.nameless;

export const noticeText = (notice: NonNullable<Notice>) =>
  notice === "paused" ? [text.paused] : [...text.disconnected];

export function turnText(turn: TurnNews): string {
  if (turn.kind === "over") return messages.board.over;
  if (turn.kind === "extraClosed") return extraRoundMessages.closed;
  if (turn.kind === "extraFull") return extraRoundMessages.full(turn.names);
  if (turn.kind === "yours") return messages.board.yourTurn;
  return text[turn.kind](named(turn.friend));
}

function changeText(before: Shown, now: Shown, ownSave: OwnSave) {
  const change = describeChange(before, now, ownSave);
  if (!change) return null;
  if (change.kind === "undone") return text.undone(change.year);
  if (change.kind === "round") {
    const { roundOpened, roundCancelled } = extraRoundMessages;
    const round = (change.opened ? roundOpened : roundCancelled)(change.number);
    return `${round} ${turnText(change.turn)}`;
  }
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

/**
 * What to read out: the difference between what was last said and the page as
 * it is. While `held`, by a dialog that makes the page inert, nothing is said.
 * `answers` counts the answered calls of one's own: what is on screen then is
 * not told, and neither is what changes while it is `toldElsewhere`, by the
 * announcement's dialog. `count` tells one announcement from an equal one
 * before it.
 */
function useSaid<Value>(
  page: { value: Value; notice: Notice },
  held: boolean,
  describe: (before: Value, now: Value) => string | null,
  { answers = 0, toldElsewhere = false } = {},
) {
  const [said, setSaid] = useState({
    ...page,
    answers,
    message: "",
    count: 0,
  });
  const { value, notice } = page;
  const answered = said.answers !== answers;
  const changed = said.value !== value || said.notice !== notice;
  if (toldElsewhere) {
    // The notice is left to be said once the dialog closes.
    if (said.value !== value) setSaid({ ...said, value, answers });
  } else if (answered && held) setSaid({ ...said, value, answers });
  else if (!held && (answered || changed)) {
    const news = [
      noticeNews(said.notice, notice),
      answered ? null : describe(said.value, value),
    ].filter((part) => part !== null);
    // A notice that goes without news leaves nothing to read.
    const cleared = said.notice !== notice ? "" : said.message;
    setSaid({
      value,
      notice,
      answers,
      message: news.length > 0 ? news.join(" ") : cleared,
      count: said.count + (news.length > 0 ? 1 : 0),
    });
  }
  return said;
}

/** What a year's draft page reads out. */
export function useAnnouncement(
  page: { board: Shown; notice: Notice },
  held: boolean,
  ownSave: OwnSave,
  toldElsewhere = false,
) {
  const { board: value, notice } = page;
  return useSaid(
    { value, notice },
    held,
    (before, now) => changeText(before, now, ownSave),
    { toldElsewhere },
  );
}

function homeChangeText(before: DraftState, now: DraftState) {
  const change = describeHomeChange(before, now);
  if (!change) return null;
  const { draft } = messages;
  switch (change.kind) {
    case "picked":
      return draft.undoPicked;
    case "ready":
      return draft.ready;
    case "missing":
      return draft.missing(change.missing);
    case "joined":
      return `${text.joined(change.count)} ${draft.missing(change.missing)}`;
    default:
      return text[change.kind](change.year);
  }
}

/** What `/` reads out. */
export function useHomeAnnouncement(
  page: { state: DraftState; notice: Notice },
  held: boolean,
  answers: number,
) {
  const { state: value, notice } = page;
  return useSaid({ value, notice }, held, homeChangeText, { answers });
}
