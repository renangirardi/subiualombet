// A poller over the held route, with its events recorded. Used by the tests of
// `hooks/seasonPoller`, with `setUpPollers`.
import { afterEach, vi } from "vitest";
import { SeasonPoller, type Notice } from "@/hooks/seasonPoller";
import type { Shown } from "@/lib/draft/liveBoard";
import {
  TWENTY,
  boardOf,
  last,
  now,
  onTheWay,
  setUpFakeRoute,
  tick,
} from "@/testing/liveDraft.harness";

export const MINUTE = 60_000;
export const OPEN = boardOf();
export const OVER = boardOf({ picks: TWENTY });

const pollers: SeasonPoller[] = [];

export function setUpPollers(): void {
  setUpFakeRoute();
  afterEach(() => pollers.splice(0).forEach((poller) => poller.stop()));
}

export function start(board: Shown = OPEN, url = "/api/seasons/2027") {
  const notices: Notice[] = [];
  const events = {
    onUpdate: vi.fn<(board: Shown) => void>(),
    onNotice: vi.fn((notice: Notice) => void notices.push(notice)),
    onSignedOut: vi.fn(),
  };
  const poller = new SeasonPoller(url, board, events);
  pollers.push(poller);
  const notice = () => notices.at(-1) ?? null;
  return { poller, events, notice };
}

export async function answer(board: Shown = OPEN) {
  last().answer(board);
  await tick(0);
}

/** Lets `ms` pass, answering every request at once with the same content. */
export async function quietly(ms: number) {
  const end = now() + ms;
  while (now() < end) {
    await tick(Math.min(1000, end - now()));
    if (onTheWay().length > 0) await answer();
  }
}
