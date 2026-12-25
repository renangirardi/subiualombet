import { boardAfterPage, sameBoard, type Shown } from "@/lib/draft/liveBoard";
import { SeasonPoller } from "./seasonPoller";
import { useLivePolled, type Live } from "./useLivePolled";

/** A new object with every page the server sends, even of the same board. */
export type Page = { board: Shown };

type Options = {
  /** Null for an address with no valid year, which never asks. */
  year: number | null;
  page: Page;
  /** Called before an update or a notice changes what is on screen. */
  beforeChange: () => void;
};

const season: Live<Shown> = {
  same: sameBoard,
  afterPage: (shown, page, metUpdate) => {
    const { board, ...after } = boardAfterPage(shown, page, metUpdate);
    return { value: board, ...after };
  },
  poll: (url, board, events) => new SeasonPoller(url, board, events),
};

/** A year's board that follows the draft by itself. */
export function useLiveSeason({ year, page, beforeChange }: Options) {
  const url = year === null ? null : `/api/seasons/${year}`;
  const { value, ...live } = useLivePolled({
    url,
    page,
    value: page.board,
    live: season,
    beforeChange,
  });
  return { board: value, ...live };
}
