// The disconnected notice of docs/features/live-draft-room.md, and what a
// stopped poller leaves behind.
import { describe, expect, it, vi } from "vitest";
import {
  STARTED,
  TWENTY,
  boardOf,
  last,
  networkBack,
  onTheWay,
  requests,
  tick,
  turnTab,
} from "@/testing/liveDraft.harness";
import {
  MINUTE,
  OVER,
  answer,
  setUpPollers,
  start,
} from "@/testing/seasonPoller.harness";

setUpPollers();

/** One pick short of the end. */
const NINETEEN = boardOf({ picks: TWENTY.slice(0, 19) });

describe("live-draft-room criterion 4: the disconnected notice", () => {
  it("comes at 6 seconds without an update, not before, and goes with the next one", async () => {
    const { notice } = start();
    await tick(5999);
    expect(notice()).toBeNull();
    await tick(1);
    expect(notice()).toBe("disconnected");
    await tick(3000);
    await answer();
    expect(notice()).toBeNull();
  });

  it("counts the 6 seconds from the last update", async () => {
    const { notice } = start();
    await tick(2000);
    await answer();
    await tick(5999);
    expect(notice()).toBeNull();
    await tick(1);
    expect(notice()).toBe("disconnected");
  });

  it("counts them from the return to the tab, and not while hidden", async () => {
    const { notice } = start();
    await turnTab("hidden");
    await tick(MINUTE);
    expect(notice()).toBeNull();
    await turnTab("visible");
    await tick(5999);
    expect(notice()).toBeNull();
    await tick(1);
    expect(notice()).toBe("disconnected");
  });

  it("keeps a notice already shown across a hidden tab, until the next update", async () => {
    const { notice } = start();
    await tick(6000);
    await turnTab("hidden");
    await turnTab("visible");
    expect(notice()).toBe("disconnected");
    await answer();
    expect(notice()).toBeNull();
  });

  it("counts them from a resume, which clears what was shown", async () => {
    const { poller, notice } = start();
    await tick(6000);
    await tick(30 * MINUTE);
    expect(notice()).toBe("paused");
    poller.resume();
    expect(notice()).toBeNull();
    await tick(5999);
    expect(notice()).toBeNull();
    await tick(1);
    expect(notice()).toBe("disconnected");
  });

  it("counts them from an update that is dropped for a page too", async () => {
    const { poller, notice } = start();
    await tick(4000);
    poller.pageApplied(false);
    await answer();
    await tick(5999);
    expect(notice()).toBeNull();
    await tick(1);
    expect(notice()).toBe("disconnected");
  });

  it("does not come after pick 20", async () => {
    const { notice } = start();
    await tick(2000);
    await answer(OVER);
    await tick(MINUTE);
    expect(notice()).toBeNull();
  });

  it("does not come when the follow-up to one's own pick 20 is lost", async () => {
    const { poller, notice } = start(NINETEEN);
    poller.changed(OVER);
    poller.pageApplied(true);
    poller.pageApplied(false);
    await answer(OVER);
    expect(onTheWay()).toHaveLength(1);
    last().lose();
    await tick(6000);
    expect(notice()).toBeNull();
  });

  it("does not come after pick 20 when two answers in a row are dropped", async () => {
    const { poller, notice } = start(NINETEEN);
    await tick(2000);
    poller.changed(OVER);
    poller.pageApplied(false);
    await answer(OVER);
    poller.pageApplied(false);
    await answer(OVER);
    expect(onTheWay()).toHaveLength(1);
    last().lose();
    await tick(6000);
    expect(notice()).toBeNull();
  });

  it("comes on a return to a finished draft whose first answer is dropped", async () => {
    const { poller, notice } = start(OVER);
    await turnTab("hidden");
    await turnTab("visible");
    poller.pageApplied(false);
    await answer(OVER);
    expect(onTheWay()).toHaveLength(1);
    last().lose();
    await tick(6000);
    expect(notice()).toBe("disconnected");
  });
});

describe("live-draft-room: the end of a poller", () => {
  it("leaves no timer and no listener, and ignores the answer on its way", async () => {
    const added = [document, window].map((target) =>
      vi.spyOn(target, "addEventListener"),
    );
    const removed = [document, window].map((target) =>
      vi.spyOn(target, "removeEventListener"),
    );
    const { poller, events } = start();
    await tick(2000);
    const pending = last();
    poller.stop();
    expect(pending.signal.aborted).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
    for (const [index, spy] of added.entries()) {
      expect(spy).toHaveBeenCalledTimes(1);
      expect(removed[index].mock.calls).toEqual(spy.mock.calls);
      spy.mockRestore();
      removed[index].mockRestore();
    }
    pending.answer(boardOf({ picks: ["Late"] }));
    await turnTab("visible");
    await networkBack();
    await tick(31 * MINUTE);
    expect(events.onUpdate).not.toHaveBeenCalled();
    expect(events.onSignedOut).not.toHaveBeenCalled();
    expect(requests).toHaveLength(1);
  });

  it("does not sign out from a 401 that arrives after it", async () => {
    const { poller, events } = start();
    await tick(2000);
    poller.stop();
    last().respond(401);
    await tick(0);
    expect(events.onSignedOut).not.toHaveBeenCalled();
  });

  it("keeps one request and its timers through a tab that flaps", async () => {
    start(boardOf({ startedAt: STARTED }));
    for (let flip = 0; flip < 50; flip += 1) {
      await turnTab("hidden");
      await tick(10);
      await turnTab("visible");
      await tick(10);
    }
    expect(onTheWay()).toHaveLength(1);
    // The request's own 5 seconds, the notice and the pause.
    expect(vi.getTimerCount()).toBe(3);
    await answer();
    expect(vi.getTimerCount()).toBe(3);
  });
});
