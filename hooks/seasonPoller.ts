// The asking for a year's draft.
import { seasonAnswer } from "@/lib/contracts/seasonState";
import { isOver, type Shown } from "@/lib/draft/liveBoard";
import { Poller, type PollerEvents as Events } from "./poller";

export type { Notice } from "./poller";

export type PollerEvents = Events<Shown>;

export class SeasonPoller extends Poller<Shown> {
  constructor(url: string, board: Shown, events: PollerEvents) {
    super(url, board, events, {
      read: (body) => {
        const parsed = seasonAnswer.safeParse(body);
        return parsed.success ? { value: parsed.data.board } : null;
      },
      isOver,
    });
  }
}
