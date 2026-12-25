// docs/features/live-home.md, criterion 2: "When it asks", on `/` itself.
import { act, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { DraftState } from "@/lib/draft/draftState";
import {
  DRAWN,
  MISSING,
  PICKED,
  READY,
  START_2027,
  answerHome,
  drawHome,
  home,
  homeUpdate,
  orderOf,
  ready,
  setUpLiveHome,
  waiting,
} from "@/testing/liveHome.harness";
import {
  TEXTS,
  button,
  focused,
  last,
  networkBack,
  now,
  onScreen,
  onTheWay,
  press,
  queryButton,
  requests,
  tick,
  turnTab,
} from "@/testing/liveDraft.harness";

setUpLiveHome();

const MINUTE = 60_000;

afterEach(() => vi.restoreAllMocks());

/** Lets `ms` pass, answering every request at once with the same state. */
async function quietly(ms: number, state: DraftState) {
  const end = now() + ms;
  while (now() < end) {
    await tick(Math.min(1000, end - now()));
    if (onTheWay().length > 0) await answerHome(state);
  }
}

const orderHeading = () =>
  screen.queryByRole("heading", { name: "Ordem do draft de 2027" });

describe("live-home criterion 2: when it asks", () => {
  it.each<[string, DraftState]>([
    ["someone is missing", MISSING],
    ["there is a start", READY],
    ["the order has no pick", DRAWN],
    [
      "an order with no pick has a start beside it",
      home(orderOf(), ready(2028)),
    ],
    [
      "an order with picks has the other year's start",
      home(orderOf({ year: 2028, hasPicks: true }), ready(2027)),
    ],
    [
      "an order with picks has someone missing for the other year",
      home(orderOf({ year: 2028, hasPicks: true }), waiting(2)),
    ],
  ])("asks, first 2 seconds after load, when %s", async (_, state) => {
    drawHome(state);
    await tick(1999);
    expect(requests).toHaveLength(0);
    await tick(1);
    expect(requests).toHaveLength(1);
    expect(last().url).toBe("/api/home");
    expect(last().init.cache).toBe("no-store");
    await answerHome(state);
    await tick(1999);
    expect(requests).toHaveLength(1);
    await tick(1);
    expect(requests).toHaveLength(2);
  });

  it("asks nothing for an order with picks and no start", async () => {
    drawHome(PICKED);
    await networkBack();
    await tick(60 * MINUTE);
    expect(requests).toHaveLength(0);
    expect(onScreen(/Sem conexão|parou de se atualizar/)).toBeNull();
  });

  it("asks on each return to the tab of a finished page until one update, then stops", async () => {
    drawHome(PICKED);
    for (const round of [1, 2]) {
      await turnTab("hidden");
      await turnTab("visible");
      expect(requests).toHaveLength(2 * round - 1);
      await act(async () => last().lose());
      await tick(2000);
      expect(requests).toHaveLength(2 * round);
      await answerHome(PICKED);
      await tick(MINUTE);
      expect(requests).toHaveLength(2 * round);
    }
  });

  it("shows the disconnected notice on a finished page only while a return to the tab gets no update", async () => {
    drawHome(PICKED);
    await turnTab("visible");
    await act(async () => last().lose());
    await tick(5999);
    expect(onScreen(/Sem conexão com o draft/)).toBeNull();
    await tick(1);
    expect(onScreen(/Sem conexão com o draft/)).not.toBeNull();
    await answerHome(PICKED);
    expect(onScreen(/Sem conexão com o draft/)).toBeNull();
    await tick(MINUTE);
    expect(requests).toHaveLength(2);
  });

  it("starts asking again when an update of a finished page shows a new year's start", async () => {
    drawHome(PICKED);
    await turnTab("visible");
    await answerHome(home(null, ready(2028, 2029)));
    expect(button("Sortear a ordem de 2028")).toBeDefined();
    await tick(2000);
    expect(requests).toHaveLength(2);
  });

  it("stops at the update that brings the first pick, when no start is left", async () => {
    drawHome(DRAWN);
    await homeUpdate(PICKED);
    await tick(60 * MINUTE);
    expect(requests).toHaveLength(1);
    expect(onScreen(/parou de se atualizar/)).toBeNull();
  });

  it("waits 2, 4, 8, 16, then 30 seconds after failures, and 2 again after an update", async () => {
    drawHome(DRAWN);
    await tick(2000);
    for (const wait of [2000, 4000, 8000, 16_000, 30_000, 30_000]) {
      const before = requests.length;
      await act(async () => last().respond(503, { error: "UNAVAILABLE" }));
      await tick(wait - 1);
      expect(requests).toHaveLength(before);
      await tick(1);
      expect(requests).toHaveLength(before + 1);
    }
    await answerHome(DRAWN);
    const before = requests.length;
    await tick(2000);
    expect(requests).toHaveLength(before + 1);
  });

  it("gives up after 5 seconds with no answer, with never two requests at once", async () => {
    drawHome(DRAWN);
    await tick(2000);
    const slow = last();
    await tick(4999);
    expect(requests).toHaveLength(1);
    expect(slow.signal.aborted).toBe(false);
    await tick(1);
    expect(slow.signal.aborted).toBe(true);
    for (let second = 0; second < 30; second += 1) {
      await tick(1000);
      expect(onTheWay().length).toBeLessThanOrEqual(1);
    }
    expect(requests.length).toBeGreaterThan(2);
    // A late answer to the abandoned one changes nothing.
    await act(async () => slow.respond(200, { draft: READY }));
    expect(queryButton(START_2027)).toBeNull();
    expect(orderHeading()).not.toBeNull();
  });

  it("asks nothing while the tab is hidden, and at once on its return and on the network's", async () => {
    drawHome(DRAWN);
    await turnTab("hidden");
    await networkBack();
    await tick(10 * MINUTE);
    expect(requests).toHaveLength(0);
    await turnTab("visible");
    expect(requests).toHaveLength(1);
    await networkBack();
    expect(requests[0].signal.aborted).toBe(true);
    expect(onTheWay()).toHaveLength(1);
  });

  it("pauses at 30 minutes without a change and not before, and the button resumes", async () => {
    drawHome(DRAWN);
    await quietly(30 * MINUTE - 1, DRAWN);
    expect(onScreen(TEXTS.paused)).toBeNull();
    await tick(1);
    expect(onScreen(TEXTS.paused)).not.toBeNull();
    const before = requests.length;
    await networkBack();
    await tick(10 * MINUTE);
    expect(requests).toHaveLength(before);
    button(TEXTS.resume).focus();
    await press(TEXTS.resume);
    expect(requests).toHaveLength(before + 1);
    expect(onScreen(TEXTS.paused)).toBeNull();
    expect(focused()).toBe(orderHeading());
  });

  it("counts the 30 minutes again from a change", async () => {
    drawHome(MISSING);
    await quietly(20 * MINUTE, MISSING);
    await homeUpdate(READY);
    await quietly(29 * MINUTE, READY);
    expect(onScreen(TEXTS.paused)).toBeNull();
    await quietly(MINUTE + 2000, READY);
    expect(onScreen(TEXTS.paused)).not.toBeNull();
  });

  it("ends a pause with a change brought by one's own start, asking at once", async () => {
    const view = drawHome(READY);
    await quietly(30 * MINUTE, READY);
    expect(onScreen(TEXTS.paused)).not.toBeNull();
    const before = requests.length;
    view.page(DRAWN);
    expect(onScreen(TEXTS.paused)).toBeNull();
    expect(requests).toHaveLength(before + 1);
  });

  it.each([
    ["a status that is not 200 or 401", 404, { draft: READY }],
    ["a body of the season's route", 200, { board: null }],
    ["a state missing its start", 200, { draft: { order: null } }],
    ["no body", 200, null],
  ])("counts %s as a failure and keeps the screen", async (_, status, body) => {
    drawHome(DRAWN);
    await tick(2000);
    await act(async () => last().respond(status, body));
    expect(orderHeading()).not.toBeNull();
    await tick(2000);
    expect(requests).toHaveLength(2);
    await act(async () => last().respond(status, body));
    await tick(3999);
    expect(requests).toHaveLength(2);
  });

  it("loads `/` once on a 401, and nothing more leaves", async () => {
    const replace = vi.fn();
    vi.stubGlobal("location", { replace });
    drawHome(DRAWN);
    await tick(2000);
    await act(async () => last().respond(401, { error: "NOT_SIGNED_IN" }));
    await turnTab("hidden");
    await turnTab("visible");
    await networkBack();
    await tick(60 * MINUTE);
    expect(replace.mock.calls).toEqual([["/"]]);
    expect(requests).toHaveLength(1);
  });

  it("asks once at a time under React's strict mode", async () => {
    drawHome(DRAWN, { strict: true });
    await tick(2000);
    expect(onTheWay()).toHaveLength(1);
    expect(requests).toHaveLength(1);
  });

  it("asks no more once it has left the page", async () => {
    const view = drawHome(DRAWN);
    await tick(2000);
    view.unmount();
    expect(last().signal.aborted).toBe(true);
    await turnTab("visible");
    await tick(MINUTE);
    expect(requests).toHaveLength(1);
  });
});
