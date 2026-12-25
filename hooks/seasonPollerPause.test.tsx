// "When the page asks" of docs/features/live-draft-room.md: the end of the
// draft, the 30-minute pause and a lost session.
import { describe, expect, it, vi } from "vitest";
import {
  boardOf,
  last,
  networkBack,
  now,
  onTheWay,
  requests,
  tick,
  turnTab,
} from "@/testing/liveDraft.harness";
import {
  MINUTE,
  OVER,
  answer,
  quietly,
  setUpPollers,
  start,
} from "@/testing/seasonPoller.harness";
import type { SeasonPoller } from "./seasonPoller";

setUpPollers();

describe("live-draft-room criterion 2: when it stops and pauses", () => {
  it("stops when an update brings pick 20", async () => {
    const { notice, events } = start();
    await tick(2000);
    await answer(OVER);
    expect(events.onUpdate).toHaveBeenCalledWith(OVER);
    await tick(31 * MINUTE);
    await networkBack();
    expect(requests).toHaveLength(1);
    expect(notice()).toBeNull();
  });

  it("stops when a page brings pick 20, with no notice from before", async () => {
    const { poller, notice } = start();
    await tick(2000);
    last().lose();
    await tick(6000);
    expect(notice()).toBe("disconnected");
    poller.changed(OVER);
    expect(notice()).toBeNull();
    const made = requests.length;
    await tick(31 * MINUTE);
    expect(requests.length).toBeLessThanOrEqual(made);
  });

  it("asks on each return to a finished draft, until it gets one update", async () => {
    const { notice } = start(OVER);
    for (const round of [1, 2]) {
      await turnTab("hidden");
      await turnTab("visible");
      const made = requests.length;
      last().lose();
      await tick(2000);
      expect(requests).toHaveLength(made + 1);
      await tick(4000);
      expect(notice()).toBe("disconnected");
      await answer(OVER);
      expect(notice()).toBeNull();
      const done = requests.length;
      await tick(MINUTE);
      expect(requests, `round ${round}`).toHaveLength(done);
    }
  });

  // "After pick 20 there is no pause".
  it("keeps asking a finished draft past 30 minutes, with no pause, until one update", async () => {
    const { notice } = start(OVER);
    await turnTab("visible");
    const began = now();
    const waits = [2, 4, 8, 16, ...Array<number>(66).fill(30)];
    for (const seconds of waits) {
      const made = requests.length;
      last().lose();
      await tick(seconds * 1000 - 1);
      expect(requests).toHaveLength(made);
      await tick(1);
      expect(requests).toHaveLength(made + 1);
    }
    expect(now() - began).toBeGreaterThan(30 * MINUTE);
    expect(notice()).toBe("disconnected");
    await answer(OVER);
    expect(notice()).toBeNull();
    const done = requests.length;
    await tick(31 * MINUTE);
    expect(requests).toHaveLength(done);
    expect(notice()).toBeNull();
  });

  it("starts asking again when a return finds a new, unfinished draft of a finished year", async () => {
    const { poller } = start(OVER);
    await turnTab("visible");
    const fresh = boardOf({ startedAt: "2027-02-01T00:00:00.000Z" });
    await answer(fresh);
    poller.changed(fresh);
    await tick(2000);
    expect(requests).toHaveLength(2);
    await answer(fresh);
    await tick(2000);
    expect(requests).toHaveLength(3);
  });

  it("starts asking again when a page brings a new, unfinished draft of a finished year", async () => {
    const { poller } = start(OVER);
    poller.changed(boardOf({ startedAt: "2027-02-01T00:00:00.000Z" }));
    expect(requests).toHaveLength(1);
  });

  it("pauses at 30 minutes with no change and not before, abandoning the request on its way", async () => {
    const { notice } = start();
    await quietly(30 * MINUTE - 3000);
    await tick(2999);
    expect(notice()).toBeNull();
    const pending = last();
    await tick(1);
    expect(notice()).toBe("paused");
    expect(onTheWay()).toEqual([]);
    expect(pending.answered || pending.signal.aborted).toBe(true);
    const made = requests.length;
    await tick(60 * MINUTE);
    await networkBack();
    expect(requests).toHaveLength(made);
    expect(notice()).toBe("paused");
  });

  it("comes to the pause while requests are failing", async () => {
    const { notice } = start();
    await tick(2000);
    for (let at = 0; at < 70; at += 1) {
      if (onTheWay().length > 0) last().lose();
      await tick(30_000);
    }
    expect(notice()).toBe("paused");
    const made = requests.length;
    await tick(MINUTE);
    expect(requests).toHaveLength(made);
  });

  it.each([
    [
      "a change",
      (poller: SeasonPoller) => poller.changed(boardOf({ picks: ["Pelé"] })),
    ],
    ["a return to the tab", () => turnTab("visible")],
    ["a resume", (poller: SeasonPoller) => poller.resume()],
  ])("counts the 30 minutes again from %s", async (_, event) => {
    const { poller, notice } = start();
    await quietly(29 * MINUTE);
    await event(poller);
    await quietly(30 * MINUTE - 1);
    expect(notice()).toBeNull();
    await tick(1);
    expect(notice()).toBe("paused");
  });

  it.each([
    ["the resume button", (poller: SeasonPoller) => poller.resume()],
    ["a return to the tab", () => turnTab("visible")],
    [
      "a change brought by one's own save",
      (poller: SeasonPoller) => poller.changed(boardOf({ picks: ["Pelé"] })),
    ],
  ])("ends a pause by %s, asking at once", async (_, event) => {
    const { poller, notice } = start();
    await tick(30 * MINUTE);
    const made = requests.length;
    await event(poller);
    expect(notice()).toBeNull();
    expect(requests).toHaveLength(made + 1);
    await answer();
    await tick(2000);
    expect(requests).toHaveLength(made + 2);
  });

  it("starts nothing when the network comes back during a pause", async () => {
    const { notice } = start();
    await tick(30 * MINUTE);
    const made = requests.length;
    await networkBack();
    await tick(MINUTE);
    expect(requests).toHaveLength(made);
    expect(notice()).toBe("paused");
  });

  it("goes to sign-out on a 401 and asks no more", async () => {
    const { events, notice } = start();
    await tick(2000);
    last().respond(401, { error: "NOT_SIGNED_IN" });
    await tick(0);
    expect(events.onSignedOut).toHaveBeenCalledTimes(1);
    await turnTab("visible");
    await networkBack();
    await tick(31 * MINUTE);
    expect(requests).toHaveLength(1);
    expect(notice()).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });
});
