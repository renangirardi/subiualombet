// "When the page asks" of docs/features/live-draft-room.md: the requests, their
// waits and failures, over a held route and a controlled clock.
import { describe, expect, it, vi } from "vitest";
import {
  TWENTY,
  boardOf,
  last,
  networkBack,
  now,
  onTheWay,
  requests,
  setVisibility,
  tick,
  turnTab,
} from "@/testing/liveDraft.harness";
import {
  MINUTE,
  OPEN,
  OVER,
  answer,
  setUpPollers,
  start,
} from "@/testing/seasonPoller.harness";

setUpPollers();

describe("live-draft-room criterion 2: when it asks", () => {
  it("first asks 2 seconds after the page loads, not before", async () => {
    start();
    await tick(1999);
    expect(requests).toHaveLength(0);
    await tick(1);
    expect(requests).toHaveLength(1);
    expect(last().url).toBe("/api/seasons/2027");
    expect(last().init.cache).toBe("no-store");
  });

  it("asks for a year with no draft and for an unfinished draft of 2020", async () => {
    const first = start(null, "/api/seasons/2028");
    await tick(2000);
    expect(last().url).toBe("/api/seasons/2028");
    first.poller.stop();
    start(boardOf({ year: 2020 }), "/api/seasons/2020");
    await tick(2000);
    expect(last().url).toBe("/api/seasons/2020");
  });

  it("asks for nothing when the draft is over at load", async () => {
    const { notice } = start(OVER);
    await tick(31 * MINUTE);
    await networkBack();
    expect(requests).toHaveLength(0);
    expect(notice()).toBeNull();
  });

  it("leaves the next request 2 seconds after an update, not after the last one left", async () => {
    const { events } = start();
    await tick(2000);
    await tick(900);
    await answer();
    expect(events.onUpdate).toHaveBeenCalledWith(OPEN);
    await tick(1999);
    expect(requests).toHaveLength(1);
    await tick(1);
    expect(requests).toHaveLength(2);
  });

  it("waits 2, 4, 8, 16 and then 30 seconds after failures, and an update returns to 2", async () => {
    start();
    await tick(2000);
    const waits: number[] = [];
    for (let failure = 0; failure < 7; failure += 1) {
      last().lose();
      const failedAt = now();
      const made = requests.length;
      while (requests.length === made) await tick(500);
      waits.push((now() - failedAt) / 1000);
    }
    expect(waits).toEqual([2, 4, 8, 16, 30, 30, 30]);
    await answer();
    await tick(2000);
    last().lose();
    const made = requests.length;
    await tick(1999);
    expect(requests).toHaveLength(made);
    await tick(1);
    expect(requests).toHaveLength(made + 1);
  });

  it("waits 2, 4 and 8 seconds after three failures, not a moment less", async () => {
    start();
    await tick(2000);
    for (const wait of [2000, 4000, 8000]) {
      last().lose();
      const made = requests.length;
      await tick(wait - 1);
      expect(requests).toHaveLength(made);
      await tick(1);
      expect(requests).toHaveLength(made + 1);
    }
  });

  it.each([
    ["no network", () => last().lose()],
    ["a 503", () => last().respond(503, { error: "UNAVAILABLE" })],
    ["a 404", () => last().respond(404, { error: "NO_SUCH_YEAR" })],
    ["a 500 with a board", () => last().respond(500, { board: null })],
    ["a 204", () => last().respond(204)],
    ["an empty object", () => last().respond(200, {})],
    ["a board that is not one", () => last().respond(200, { board: "x" })],
    ["a board with three players", () => last().answer(threePlayers())],
    ["21 picks", () => last().answer(boardOf({ picks: [...TWENTY, "x"] }))],
  ])("counts %s as a failure, which changes nothing", async (_, fail) => {
    const { events } = start();
    await tick(2000);
    fail();
    await tick(0);
    expect(events.onUpdate).not.toHaveBeenCalled();
    expect(events.onSignedOut).not.toHaveBeenCalled();
    await tick(2000);
    expect(requests).toHaveLength(2);
  });

  it("counts a body that cannot be read as a failure", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        status: 200,
        json: async () => {
          throw new SyntaxError("Unexpected token <");
        },
      })),
    );
    const { events } = start();
    await tick(2000);
    await tick(2000);
    expect(events.onUpdate).not.toHaveBeenCalled();
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("abandons a request with no answer at 5 seconds, not before, and counts it as failed", async () => {
    const { events } = start();
    await tick(2000);
    const slow = last();
    await tick(4999);
    expect(slow.signal.aborted).toBe(false);
    await tick(1);
    expect(slow.signal.aborted).toBe(true);
    slow.answer(boardOf({ picks: ["Late"] }));
    await tick(1999);
    expect(events.onUpdate).not.toHaveBeenCalled();
    expect(requests).toHaveLength(1);
    await tick(1);
    expect(requests).toHaveLength(2);
    // The second failure in a row waits longer.
    await tick(5000 + 3999);
    expect(requests).toHaveLength(2);
    await tick(1);
    expect(requests).toHaveLength(3);
  });

  it("never has more than one request on its way", async () => {
    const { poller } = start();
    let most = 0;
    for (let step = 0; step < 240; step += 1) {
      await tick(500);
      if (step % 7 === 0) await turnTab("visible");
      if (step % 11 === 0) await networkBack();
      if (step % 13 === 0) poller.pageApplied(true);
      if (step % 17 === 0) poller.resume();
      most = Math.max(most, onTheWay().length);
      if (step % 5 === 0 && onTheWay().length > 0) await answer();
    }
    expect(most).toBe(1);
  });

  it("sends nothing more while the tab is hidden, and takes the answer on its way", async () => {
    const { events, notice } = start();
    await tick(2000);
    await turnTab("hidden");
    await answer(boardOf({ picks: ["Pelé"] }));
    expect(events.onUpdate).toHaveBeenCalledTimes(1);
    await tick(10 * MINUTE);
    await networkBack();
    expect(requests).toHaveLength(1);
    expect(notice()).toBeNull();
  });

  it("sends nothing from a tab that loads hidden, until it is visible", async () => {
    setVisibility("hidden");
    start();
    await tick(MINUTE);
    await networkBack();
    expect(requests).toHaveLength(0);
    await turnTab("visible");
    expect(requests).toHaveLength(1);
  });

  it("retries nothing while hidden, after a failure that arrives then", async () => {
    start();
    await tick(2000);
    await turnTab("hidden");
    await tick(MINUTE);
    expect(requests).toHaveLength(1);
  });

  it.each([
    ["the tab is visible again", () => turnTab("visible")],
    ["the network is back", networkBack],
  ])(
    "asks at once when %s, and abandons the older request",
    async (_, event) => {
      const { events } = start();
      await tick(2000);
      const older = last();
      await tick(1000);
      await event();
      expect(requests).toHaveLength(2);
      expect(older.signal.aborted).toBe(true);
      older.answer(boardOf({ picks: ["Old"] }));
      await tick(0);
      expect(events.onUpdate).not.toHaveBeenCalled();
      await answer();
      expect(events.onUpdate).toHaveBeenCalledTimes(1);
    },
  );

  it("asks at once when the network is back in the middle of a long wait", async () => {
    start();
    await tick(2000);
    for (let failure = 0; failure < 4; failure += 1) {
      last().lose();
      await tick(30_000);
    }
    last().lose();
    await tick(0);
    const made = requests.length;
    await networkBack();
    expect(requests).toHaveLength(made + 1);
  });
});

function threePlayers() {
  return { ...OPEN, players: OPEN.players.slice(1) };
}
