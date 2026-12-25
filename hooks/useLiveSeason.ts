import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from "react";
import { boardAfterPage, sameBoard, type Shown } from "@/lib/draft/liveBoard";
import { createCallLedger } from "./callLedger";
import { SeasonPoller, type Notice, type PollerEvents } from "./seasonPoller";

/** A new object with every page the server sends, even of the same board. */
export type Page = { board: Shown };

type State = {
  page: Page;
  board: Shown;
  /** A new object each time a server's page is the one applied. */
  applied: { askAgain: boolean } | null;
};

type Options = {
  /** Null for an address with no valid year, which never asks. */
  year: number | null;
  page: Page;
  /** Called before an update or a notice changes what is on screen. */
  beforeChange: () => void;
};

/** An update with the same content changes nothing. */
const withUpdate = (state: State, board: Shown): State =>
  sameBoard(state.board, board) ? state : { ...state, board };

type Latest = {
  board: Shown;
  notice: Notice;
  beforeChange: () => void;
};

/** What the poller's news does to the page. */
const pollerEvents = (
  latest: RefObject<Latest>,
  updated: () => void,
  setState: Dispatch<SetStateAction<State>>,
  setNotice: (notice: Notice) => void,
): PollerEvents => ({
  onUpdate: (board) => {
    updated();
    const { board: shown, beforeChange } = latest.current;
    if (!sameBoard(shown, board)) beforeChange();
    setState((now) => withUpdate(now, board));
  },
  onNotice: (notice) => {
    if (notice !== latest.current.notice) latest.current.beforeChange();
    latest.current.notice = notice;
    setNotice(notice);
  },
  // As a reload would: the page sends who is not signed in to `/`.
  onSignedOut: () => window.location.replace("/"),
});

/** The shown board: from the server's pages, unless an update is newer. */
function useShownBoard(page: Page, metUpdate: () => boolean) {
  const [state, setState] = useState<State>({
    page,
    board: page.board,
    applied: null,
  });
  if (state.page !== page) {
    const after = boardAfterPage(state.board, page.board, metUpdate());
    const same = sameBoard(state.board, after.board);
    setState({
      page,
      board: same ? state.board : after.board,
      applied: after.applied ? { askAgain: after.askAgain } : state.applied,
    });
  }
  return [state, setState] as const;
}

/**
 * A year's board that follows the draft by itself, the only place that knows
 * how: by polling. `duringCall` goes around each server action, so that its
 * page and the updates that crossed it are put in order.
 */
export function useLiveSeason({ year, page, beforeChange }: Options) {
  const [ledger] = useState(createCallLedger);
  const [state, setState] = useShownBoard(page, ledger.metUpdate);
  const [notice, setNotice] = useState<Notice>(null);
  const poller = useRef<SeasonPoller | null>(null);
  const latest = useRef<Latest>({ board: state.board, notice, beforeChange });

  useLayoutEffect(() => {
    latest.current.beforeChange = beforeChange;
  });
  // Before the board's: a page makes stale what left before it, never the
  // request that its change sends.
  useLayoutEffect(() => {
    if (state.applied) poller.current?.pageApplied(state.applied.askAgain);
  }, [state.applied]);
  useLayoutEffect(() => {
    if (latest.current.board === state.board) return;
    latest.current.board = state.board;
    poller.current?.changed(state.board);
  }, [state.board]);

  useEffect(() => {
    if (year === null) return;
    const live = new SeasonPoller(
      `/api/seasons/${year}`,
      latest.current.board,
      pollerEvents(latest, ledger.updated, setState, setNotice),
    );
    poller.current = live;
    const known = latest.current;
    return () => {
      live.stop();
      poller.current = null;
      known.notice = null;
      setNotice(null);
    };
  }, [year, ledger, setState]);

  return {
    board: state.board,
    notice,
    resume: () => poller.current?.resume(),
    duringCall: ledger.during,
  };
}
