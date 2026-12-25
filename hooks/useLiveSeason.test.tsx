// "Which state wins" of docs/features/live-draft-room.md, forced by holding the
// answers of the route and of a server action, and the hook's own life.
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Shown } from "@/lib/draft/liveBoard";
import {
  AGAIN,
  TWENTY,
  answerNow,
  boardOf,
  last,
  onTheWay,
  requests,
  tick,
  turnTab,
  setUpFakeRoute,
} from "@/testing/liveDraft.harness";
import { useLiveSeason, type Page } from "./useLiveSeason";

setUpFakeRoute();

const ONE = boardOf({ picks: ["Pelé"] });

function follow(board: Shown, options: { strict?: boolean } = {}) {
  const beforeChange = vi.fn();
  const view = renderHook(
    ({ page }: { page: Page }) =>
      useLiveSeason({ year: 2027, page, beforeChange }),
    {
      initialProps: { page: { board } },
      reactStrictMode: options.strict,
    },
  );
  const shown = () => view.result.current.board;
  /** A server's page arrives: a new object, as each time. */
  const page = (next: Shown) => view.rerender({ page: { board: next } });
  /** Makes a call of a server action, and holds it. */
  function call() {
    let end!: () => void;
    const held = new Promise<void>((resolve) => (end = resolve));
    void view.result.current.duringCall(() => held);
    /** The call ends and its page arrives. */
    return async (next: Shown) => {
      await act(async () => {
        end();
        page(next);
      });
    };
  }
  return { ...view, shown, page, call, beforeChange };
}

describe("live-draft-room criterion 4: never backwards", () => {
  it("drops an update whose request left before an answer's page, and asks again at once", async () => {
    const view = follow(boardOf());
    await tick(2000);
    const crossed = last();
    const saved = view.call();
    await saved(ONE);
    await act(async () => crossed.answer(boardOf()));
    expect(view.shown()).toEqual(ONE);
    expect(requests).toHaveLength(2);
    await answerNow(boardOf({ picks: ["Pelé", "Zico"] }));
    expect(view.shown()!.picks).toEqual(["Pelé", "Zico"]);
  });

  it("drops it even when that update would be newer", async () => {
    const view = follow(boardOf());
    await tick(2000);
    const crossed = last();
    view.page(ONE);
    await act(async () => crossed.answer(boardOf({ picks: ["Pelé", "Zico"] })));
    expect(view.shown()).toEqual(ONE);
    expect(requests).toHaveLength(2);
  });

  it("never changes the page with an abandoned request", async () => {
    const view = follow(ONE);
    await tick(2000);
    const slow = last();
    await tick(5000);
    await act(async () => slow.answer(boardOf()));
    expect(view.shown()).toEqual(ONE);
  });

  const later = boardOf({ startedAt: AGAIN });
  const two = boardOf({ picks: ["Pelé", "Zico"] });

  it.each([
    ["the update has a later draft", later, ONE, later],
    ["the page has a later draft", two, later, later],
    ["the update has more picks", two, ONE, two],
    ["the page has more picks", ONE, two, two],
  ])(
    "keeps the newer of the two when %s, with no extra request",
    async (_, updated, answered, stays) => {
      const view = follow(boardOf());
      const saved = view.call();
      await tick(2000);
      await answerNow(updated);
      await saved(answered);
      expect(view.shown()).toEqual(stays);
      expect(onTheWay()).toHaveLength(0);
    },
  );

  const corrected = boardOf({ picks: ["Edson"] });

  it.each([
    ["the same number of picks", corrected, ONE],
    ["no draft in the update", null, ONE],
    ["no draft in the page", ONE, null],
  ])(
    "keeps the answer's page and asks at once with %s",
    async (_, updated, answered) => {
      const view = follow(boardOf());
      const saved = view.call();
      await tick(2000);
      await answerNow(updated);
      await saved(answered);
      expect(view.shown()).toEqual(answered);
      expect(requests).toHaveLength(2);
    },
  );

  it("takes a page with fewer picks when no update was applied during the call", async () => {
    const view = follow(boardOf());
    await tick(2000);
    await answerNow(boardOf({ picks: ["Pelé", "Zico"] }));
    const saved = view.call();
    await saved(ONE);
    expect(view.shown()).toEqual(ONE);
    expect(requests).toHaveLength(1);
  });

  it("applies an update while the call is still on its way", async () => {
    const view = follow(boardOf());
    view.call();
    await tick(2000);
    await answerNow(ONE);
    expect(view.shown()).toEqual(ONE);
  });
});

describe("live-draft-room: the shown board and its poller", () => {
  it("keeps the same board, and tells of no change, when an update has the same content", async () => {
    const view = follow(ONE);
    const first = view.shown();
    await tick(2000);
    await answerNow(boardOf({ picks: ["Pelé"] }));
    expect(view.shown()).toBe(first);
    expect(view.beforeChange).not.toHaveBeenCalled();
  });

  it("asks nothing for an address with no valid year", async () => {
    renderHook(() =>
      useLiveSeason({
        year: null,
        page: { board: null },
        beforeChange: () => {},
      }),
    );
    await turnTab("visible");
    await tick(60 * 60_000);
    expect(requests).toHaveLength(0);
  });

  it("has one request on its way in Strict Mode, and none of its timers after it", async () => {
    const view = follow(boardOf(), { strict: true });
    await tick(2000);
    expect(requests).toHaveLength(1);
    await answerNow(ONE);
    expect(view.shown()).toEqual(ONE);
    await tick(2000);
    const pending = last();
    view.unmount();
    expect(pending.signal.aborted).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("ignores an answer that arrives after it left the page, and asks no more", async () => {
    const replace = vi.fn();
    vi.stubGlobal("location", { replace });
    const view = follow(boardOf());
    await tick(2000);
    const pending = last();
    view.unmount();
    await act(async () => pending.respond(401));
    await turnTab("visible");
    await tick(60_000);
    expect(replace).not.toHaveBeenCalled();
    expect(requests).toHaveLength(1);
  });

  // "When the page asks": "After pick 20 there is no notice, except while a
  // return to the tab cannot get its update."
  it("shows no notice after one's own pick 20, when the request that follows it fails", async () => {
    const view = follow(boardOf({ picks: TWENTY.slice(0, 19) }));
    await tick(2000);
    const crossed = last();
    const saved = view.call();
    await saved(boardOf({ picks: TWENTY }));
    await act(async () =>
      crossed.answer(boardOf({ picks: TWENTY.slice(0, 19) })),
    );
    // Rule 1: another request leaves at once. The network drops it.
    await act(async () => last().lose());
    await tick(6000);
    expect(view.result.current.notice).toBeNull();
  });
});

const TWO = boardOf({ picks: ["Pelé", "Zico"] });
const OVER = boardOf({ picks: TWENTY });

describe("live-draft-room: the request that a page's change sends", () => {
  it("applies the answer of the one request sent when one's own save ends a pause", async () => {
    const view = follow(boardOf());
    await tick(30 * 60_000);
    expect(view.result.current.notice).toBe("paused");
    const made = requests.length;
    await view.call()(ONE);
    expect(requests).toHaveLength(made + 1);
    await answerNow(TWO);
    expect(view.shown()).toEqual(TWO);
    expect(requests).toHaveLength(made + 1);
  });

  it("applies it too when a page replaces a finished draft while one is out", async () => {
    const view = follow(OVER);
    await turnTab("visible");
    const old = last();
    view.page(boardOf({ startedAt: AGAIN }));
    expect(old.signal.aborted).toBe(true);
    expect(requests).toHaveLength(2);
    const newer = boardOf({ startedAt: AGAIN, picks: ["Zico"] });
    await answerNow(newer);
    expect(view.shown()).toEqual(newer);
    expect(requests).toHaveLength(2);
  });
});

describe("live-draft-room: a page with 20 picks that asks again", () => {
  /** The request the page asked for is lost, and another leaves. */
  async function retried(made: number) {
    expect(requests).toHaveLength(made + 1);
    await act(async () => last().lose());
    await tick(2000);
    expect(requests).toHaveLength(made + 2);
    expect(onTheWay()).toHaveLength(1);
  }

  it("retries the request after it fails", async () => {
    const view = follow(null);
    const saved = view.call();
    await tick(2000);
    await answerNow(null);
    const made = requests.length;
    await saved(OVER);
    await retried(made);
  });

  it("sends it, and retries it, though the page ends a pause", async () => {
    const view = follow(null);
    for (let asked = 0; asked < 898; asked += 1) {
      await tick(2000);
      await answerNow(null);
    }
    const saved = view.call();
    await tick(2000);
    await answerNow(null);
    await tick(2000);
    expect(view.result.current.notice).toBe("paused");
    const made = requests.length;
    await saved(OVER);
    expect(view.result.current.notice).toBeNull();
    await retried(made);
  });
});

describe("live-draft-room: the notice of another year", () => {
  it("starts from no notice, and tells of the next one before it shows", async () => {
    const beforeChange = vi.fn();
    const page: Page = { board: null };
    const view = renderHook(
      ({ year }) => useLiveSeason({ year, page, beforeChange }),
      { initialProps: { year: 2027 } },
    );
    await tick(6000);
    expect(view.result.current.notice).toBe("disconnected");
    view.rerender({ year: 2028 });
    expect(view.result.current.notice).toBeNull();
    beforeChange.mockClear();
    await tick(6000);
    expect(view.result.current.notice).toBe("disconnected");
    expect(beforeChange).toHaveBeenCalled();
  });
});
